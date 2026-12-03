// MQTT-over-WSS transport (DEFAULT for the public site).
// Why: WebRTC/P2P is blocked outright in many networks and browsers. MQTT
// over secure WebSocket is ordinary HTTPS-shaped traffic and works anywhere.
// Bus: public brokers (wss). Public game state travels in plaintext on the
// room topic — it contains no secrets by construction (publicState()).
// Private snapshots are ECDH + AES-GCM encrypted per player (see crypto.ts).
// The host's browser runs the authoritative HostEngine, exactly as in the
// PeerJS transport; if the host leaves, its MQTT last-will closes the room.
//
// Broker selection is deterministic PER ROOM (see brokers.ts, v27):
// the old parallel race could split one room across two brokers —
// separate MQTT universes — which hung joins on "connecting…" forever.
//
// Resilience (v25, from live-play reports):
// - If the chosen broker dies for THIS browser/network (1 of the PO's 4
//   browsers had exactly that: buttons silently dead), mqtt.js would loop
//   reconnecting to the same dead broker forever. After ~9s offline we now
//   tear the client down and RE-RACE all brokers; another one usually works.
// - Every (re)connect re-sends the guest join, so a connection that dropped
//   long enough for the broker to fire the leave-will rejoins seamlessly.
// - Each connection carries a random `conn` nonce baked into its leave-will.
//   The host only honours a __gone whose nonce matches the player's LATEST
//   join — so the stale will of a pre-F5 connection can no longer kick a
//   player who already refreshed and rejoined.
import mqtt, { MqttClient } from 'mqtt';
import { engineFor, EngineLike } from './engines';
import { generateKeys, deriveAesKey, encryptJson, decryptJson, KeySet } from './crypto';
import { makeRoomCode, getClientId, getStoredClientId, setStoredClientId, rememberRoomPlayer, recallRoomPlayers } from './util';
import type { Net, Handlers } from './net';
import { brokerOrder, connectMqttSequential, connectMqttParallel, connectMqttRacePreferred } from './brokers';
import { myAvatarId } from '../platform/art';
import type { EngineHooks } from '../games/cheese-thief/hostEngine';

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Mouse';
const nonce = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const b64raw = (buf: Uint8Array) => btoa(String.fromCharCode(...buf));
const unb64raw = (b: string) => Uint8Array.from(atob(b), c => c.charCodeAt(0));
async function importRoomKey(b64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', unb64raw(b64) as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export function createMqttNet(h: Handlers, gameId = 'cheese-thief'): Net {
  // Platform rule: every game's rooms live under its own topic tree,
  // so two games can never share (or collide on) a room code.
  const topic = (code: string, part: string) => `ct1/${gameId}/${code}/${part}`;
  let client: MqttClient | null = null;
  let engine: EngineLike | null = null;
  let myId = getStoredClientId() ?? ''; // resolved per room in startHost/startClient (Sushi H1)
  let roomCode = '';
  let isHost = false;
  let myKeys: KeySet | null = null;
  let hostPubJwk: JsonWebKey | null = null;
  let aesKey: CryptoKey | null = null; // client side: key shared with host
  const hostAes = new Map<string, CryptoKey>(); // host side: per-player keys
  const playerConn = new Map<string, string>(); // host side: latest conn nonce per player
  let joinedFired = false;
  let myName = '';
  let willConn = ''; // guest: nonce baked into the CURRENT client's will
  let makeExtra: (() => mqtt.IClientOptions) | null = null;
  let bindCurrent: (() => void) | null = null;
  let joinTimer: ReturnType<typeof setTimeout> | null = null;
  let raceClients: MqttClient[] = []; // in-flight parallel join clients (ended on win/cancel)
  let order: string[] = [];
  let brokerIdx = 0;
  let failoverTimer: ReturnType<typeof setTimeout> | null = null;
  // Host migration (v28): the host continuously publishes an AES-GCM
  // encrypted snapshot of the whole engine state (key shared with every
  // player inside their private channel). If the host dies, the
  // longest-present guest restores it and takes over — the room survives
  // a host F5 / crash / dead phone.
  let roomKey: CryptoKey | null = null;
  let roomKeyB64 = '';
  let myEscrowKeyB64 = '';
  const pubKeys = new Map<string, JsonWebKey>();
  let lastPub: any | null = null;
  // Snapshot bookkeeping (Sushi H2): the last engine state we preserved.
  let lastSnapStateJson = '';
  let snapInFlight = false;
  let snapDirty = false;
  let hostSince = 0;
  let starting = false; // a create/join walk is already in flight
  let attemptSeq = 0; // bumped by every create/join AND by cancelConnect
  let candidacy = false;
  let claimTimer: ReturnType<typeof setTimeout> | null = null;
  let latestSnap: any = null;
  const claimsSeen = new Map<string, number>();
  let migrating = false;
  let failoverBusy = false;
  let left = false;
  // Guest intents tapped while no host is serving (Coup M5): queued here
  // and replayed once a host is back, never silently dropped.
  let pendingIntents: Array<{ action: string; extra: object; key: string }> = [];
  // In-flight rejoin-probe clients (ended on cancel/leave like raceClients).
  let probeClients: MqttClient[] = [];

  const fireJoinedOnce = (isH: boolean) => {
    if (!joinedFired) { joinedFired = true; starting = false; h.onJoined(roomCode, myId, isH); }
  };
  const notifyError = (m: string) => {
    starting = false;
    pendingIntents = []; // the session is over; queued taps die with it
    if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
    h.onError(m);
  };

  // Guest intents tapped while no host is serving (Coup M5) queue here
  // instead of publishing into the void, and replay once a host is back.
  // The game is frozen while hostless, so a replayed tap applies to the
  // same state it was tapped against, and the engine still validates it.
  // Exact duplicates collapse to one; the queue is bounded and dies with
  // the session (leave/cancel/error).
  function hostDown() { return !engine && (candidacy || migrating || !client || !client.connected); }
  function queueIntent(action: string, extra: object) {
    const key = JSON.stringify([action, extra]);
    if (pendingIntents.some((q) => q.key === key)) return;
    pendingIntents.push({ action, extra, key });
    if (pendingIntents.length > 20) pendingIntents.shift();
  }
  function flushIntents() {
    if (!pendingIntents.length) return;
    const queued = pendingIntents; pendingIntents = [];
    for (const q of queued) intent(q.action, q.extra);
  }

  /* ----- connection lifecycle: surface status + broker failover ----- */
  function watchLifecycle(c: MqttClient) {
    c.on('connect', () => {
      if (failoverTimer) { clearTimeout(failoverTimer); failoverTimer = null; }
      h.onStatus('NET_OK');
    });
    const lost = () => {
      h.onStatus('NET_LOST');
      if (failoverTimer || left) return;
      failoverTimer = setTimeout(() => {
        failoverTimer = null;
        if (left || !client || client.connected) return;
        void failover();
      }, 3000);
    };
    c.on('offline', lost);
    c.on('reconnect', () => h.onStatus('NET_LOST'));
  }

  async function failover() {
    if (failoverBusy || left || !makeExtra || !bindCurrent) return;
    failoverBusy = true;
    try {
      const old = client;
      try { old?.end(true); } catch { /* noop */ }
      const r = await connectMqttSequential(order, (brokerIdx + 1) % order.length, makeExtra());
      client = r.client; brokerIdx = r.idx;
      watchLifecycle(client);
      bindCurrent();
    } catch {
      h.onStatus('NET_LOST');
      if (!failoverTimer && !left) {
        failoverTimer = setTimeout(() => { failoverTimer = null; void failover(); }, 3000);
      }
    } finally { failoverBusy = false; }
  }

  function makeHooks(): EngineHooks {
    return {
      sendPub: (pub) => {
        h.onState(pub); // host's own UI
        client?.publish(topic(roomCode, 'pub'), JSON.stringify({ type: 'state', data: pub }), { retain: true, qos: 1 });
        void maybeSnapshot();
      },
      sendPriv: (pid, priv) => {
        // Every private snapshot carries the room escrow key: it is what
        // lets any player restore the room if this host dies.
        if (roomKeyB64) (priv as any).escrowKey = roomKeyB64;
        if (pid === myId) { h.onPrivate(priv); return; }
        const key = hostAes.get(pid);
        if (!key || !client) return; // key arrives with the join message
        encryptJson(key, { type: 'private', data: priv }).then(enc =>
          client?.publish(topic(roomCode, 'p/' + pid), JSON.stringify(enc), { qos: 1 }));
      },
      sendError: (pid, msg) => {
        if (pid === myId) { h.onError(msg); return; }
        client?.publish(topic(roomCode, 'p/' + pid), JSON.stringify({ type: 'error', msg }), { qos: 1 });
      },
    };
  }

  // Snapshot the engine state for host migration (v28). The old code
  // throttled to one snapshot per 2.5s within a phase — so a turn that
  // resolved just after a snapshot was REWOUND when the host died (Sushi
  // H2: the successor restored the pre-resolution state). A broadcast
  // whose engine state differs from the last snapshot ALWAYS snapshots,
  // throttle or not; identical re-broadcasts still skip (nothing new to
  // preserve). Snapshots in flight serialize so a newer state can never
  // be overwritten by an older encryption finishing later.
  async function maybeSnapshot() {
    if (!engine || !roomKey) return;
    let stateJson: string;
    try { stateJson = JSON.stringify(engine.state); } catch { return; }
    if (stateJson === lastSnapStateJson) return;
    lastSnapStateJson = stateJson;
    if (snapInFlight) { snapDirty = true; return; }
    snapInFlight = true;
    try {
      for (;;) {
        snapDirty = false;
        try {
          const data = JSON.stringify({ v: 1, state: engine.state, pubKeys: Object.fromEntries(pubKeys), savedAt: Date.now() });
          const enc = await encryptJson(roomKey, { type: 'snapshot', data });
          client?.publish(topic(roomCode, 'snap'), JSON.stringify(enc), { retain: true, qos: 1 });
        } catch { /* escrow is best-effort */ }
        if (!snapDirty) break;
      }
    } finally { snapInFlight = false; }
  }

  /** Resolve this tab's player id for the room being entered (Sushi H1).
   *  A tab that already has an id keeps it. A FRESH tab (no session id)
   *  reuses an id this browser remembered for this room+name — but ONLY
   *  after the room's own retained state proves that seat is free
   *  (disconnected or gone). A live seat means another tab of mine is
   *  still in the room, so the fresh tab takes a new id instead — the
   *  two-tabs-same-room case keeps working. Returns false if the attempt
   *  was cancelled while the probe was running. */
  async function resolveMyId(att: number): Promise<boolean> {
    const stored = getStoredClientId();
    if (stored) { myId = stored; rememberRoomPlayer(gameId, roomCode, myName, myId); return true; }
    const cands = recallRoomPlayers(gameId, roomCode, myName);
    if (!cands.length) { myId = getClientId(); rememberRoomPlayer(gameId, roomCode, myName, myId); return true; }
    const reuse = await probeReuseCandidates(cands);
    if (att !== attemptSeq || left) return false;
    if (reuse) { myId = reuse; setStoredClientId(reuse); }
    else myId = getClientId();
    rememberRoomPlayer(gameId, roomCode, myName, myId);
    return true;
  }

  /** Read the room's retained public state from the bus and decide
   *  whether a remembered player id is safe to reuse: the first
   *  candidate whose seat is disconnected (or absent from the room)
   *  wins. Returns null when every remembered seat is live in another
   *  tab — or when no state answers at all (unproven means do NOT reuse:
   *  a live seat must never be stolen on a guess). Probe-only clients
   *  carry no will, so ending them has no side effects. */
  function probeReuseCandidates(cands: string[]): Promise<string | null> {
    return new Promise((resolve) => {
      let done = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = (id: string | null) => {
        if (done) return; done = true;
        if (timer) clearTimeout(timer);
        for (const c of probeClients) { try { c.removeAllListeners(); c.end(true); } catch { /* noop */ } }
        probeClients = [];
        resolve(id);
      };
      timer = setTimeout(() => finish(null), 1500);
      const onState = (data: any) => {
        const players = Array.isArray(data?.players) ? data.players : [];
        for (const id of cands) {
          const seat = players.find((p: any) => p.id === id);
          if (!seat || seat.connected === false) { finish(id); return; }
        }
        finish(null);
      };
      const factory = () => ({
        opts: { clientId: 'ct-p-' + Math.random().toString(36).slice(2, 9), reconnectPeriod: 0 } as mqtt.IClientOptions,
        tag: 0,
      });
      void connectMqttParallel(order, factory, (c) => {
        if (done) { try { c.end(true); } catch { /* noop */ } return; }
        probeClients.push(c);
        c.subscribe(topic(roomCode, 'pub'), { qos: 1 });
        c.on('message', (_t, payload) => {
          if (done) return;
          let msg: any; try { msg = JSON.parse(payload.toString()); } catch { return; }
          if (msg?.type === 'state' && msg.data) onState(msg.data);
        });
      }).then(() => { if (!done) finish(null); });
    });
  }

  /* ---------- HOST ---------- */
  function bindHost(c: MqttClient) {
    c.subscribe(topic(roomCode, 'in'), { qos: 1 });
    c.subscribe(topic(roomCode, 'claim'), { qos: 1 });
    c.on('message', async (_t, payload) => {
      let msg: any; try { msg = JSON.parse(payload.toString()); } catch { return; }
      if (_t === topic(roomCode, 'claim')) {
        // A successor was elected while I was unreachable: stand down and
        // rejoin my own room as a guest rather than fight over it.
        if (msg.by && msg.by !== myId && (+msg.ts || 0) > hostSince && engine && !migrating) void standDown();
        return;
      }
      if (msg.type === 'join') {
        const pid = String(msg.clientId);
        playerConn.set(pid, String(msg.conn ?? ''));
        if (msg.pubJwk) pubKeys.set(pid, msg.pubJwk);
        const verdict = engine!.canAcceptJoin(pid);
        if (verdict !== 'ok') {
          c.publish(topic(roomCode, 'p/' + pid),
            JSON.stringify({ type: 'error', msg: verdict === 'full' ? 'ROOM_FULL' : 'GAME_STARTED' }), { qos: 1 });
          return;
        }
        try {
          const key = await deriveAesKey(myKeys!.pair.privateKey, msg.pubJwk);
          hostAes.set(pid, key);
        } catch { return; }
        engine!.addPlayer(pid, String(msg.name || 'Mouse'), false, typeof msg.avatar === 'string' ? msg.avatar : undefined);
        c.publish(topic(roomCode, 'p/' + pid),
          JSON.stringify({ type: 'joined', code: roomCode, playerId: pid, isHost: false, hostPubJwk: myKeys!.pubJwk }), { qos: 1 });
        engine!.broadcast();
      } else if (msg.type === 'intent' && msg.playerId) {
        if (msg.action === '__gone') {
          // Ignore a STALE will: if the player has since rejoined on a new
          // connection (F5 / failover), its nonce no longer matches.
          const known = playerConn.get(String(msg.playerId));
          if (msg.conn && known && msg.conn !== known) return;
          engine!.disconnect(String(msg.playerId));
          return;
        }
        const p = engine!.state.players.find((x: any) => x.id === msg.playerId);
        if (p) engine!.handle(p, msg);
      }
    });
    // After a connection gap, push a fresh snapshot so nobody stays stale.
    c.on('connect', () => { try { engine?.broadcast(); } catch { /* noop */ } });
  }

  async function startHost(name: string, att: number) {
    roomCode = makeRoomCode(); isHost = true; joinedFired = false; left = false;
    myName = name;
    order = brokerOrder(roomCode);
    if (!await resolveMyId(att)) return; // cancelled while resolving the id
    h.onStatus('STATUS_CREATING');
    myKeys = await generateKeys();
    const rawKey = crypto.getRandomValues(new Uint8Array(32));
    roomKeyB64 = b64raw(rawKey);
    roomKey = await importRoomKey(roomKeyB64);
    hostSince = Date.now();
    const Ctor = engineFor(gameId);
    if (!Ctor) { h.onError('GAME_NOT_SUPPORTED'); return; }
    engine = new Ctor(roomCode, makeHooks());
    makeExtra = () => ({ clientId: 'ct-h-' + myId + '-' + Math.random().toString(36).slice(2, 7),
      will: { topic: topic(roomCode, 'pub'), payload: JSON.stringify({ type: 'hostGone' }), retain: true, qos: 1 } as any });
    bindCurrent = () => { if (client) bindHost(client); };
    // HOST RACE (v40.2): connect to every broker in parallel, preferring
    // the first in the room's order — a dead first broker costs ~1.5s
    // instead of ~16s of sequential walking, and the common case still
    // lands on the deterministic first broker (v27).
    const rh = await connectMqttRacePreferred(order, makeExtra, 1500, (c) => raceClients.push(c));
    raceClients = [];
    if (att !== attemptSeq) { try { rh.client.end(true); } catch { /* noop */ } return; } // cancelled mid-race
    client = rh.client; brokerIdx = rh.idx;
    watchLifecycle(client);
    bindCurrent();
    engine.addPlayer(myId, cleanName(name), true, myAvatarId());
    fireJoinedOnce(true);
    engine.broadcast();
  }

  /* ---------- CLIENT ---------- */
  function bindGuest(c: MqttClient) {
    c.subscribe(topic(roomCode, 'pub'), { qos: 1 });
    c.subscribe(topic(roomCode, 'p/' + myId), { qos: 1 });
    // (Re)join on EVERY transport connect: if the broker fired our
    // leave-will during a long drop, the host marked us gone — re-joining
    // with the current connection's nonce restores us seamlessly.
    const sendJoin = () => {
      c.publish(topic(roomCode, 'in'), JSON.stringify({
        type: 'join', clientId: myId, name: cleanName(myName), avatar: myAvatarId(), pubJwk: myKeys!.pubJwk, conn: willConn,
      }), { qos: 1 });
    };
    c.on('message', async (t, payload, packet) => {
      let msg: any; try { msg = JSON.parse(payload.toString()); } catch { return; }
      if (t === topic(roomCode, 'claim')) {
        if (msg.by && msg.by !== myId) {
          claimsSeen.set(String(msg.by), +msg.ts || 0);
          // Someone else is taking over — cancel my own bid.
          if (claimTimer) { clearTimeout(claimTimer); claimTimer = null; }
        }
        return;
      }
      if (t === topic(roomCode, 'snap')) { latestSnap = msg; return; }
      if (t === topic(roomCode, 'pub')) {
        if (msg.type === 'state') {
          lastPub = msg.data;
          candidacy = false; // a host is serving again
          h.onState(msg.data);
          // A state here means a host is serving (a dead host's will
          // overwrites the retained state with hostGone, so this is
          // never the dead host's): replay taps queued while hostless.
          flushIntents();
        } else if (msg.type === 'migrated') {
          sendJoin(); // rekey my private channel against the successor host
          flushIntents(); // the successor is serving now
        } else if (msg.type === 'hostGone') {
          onHostGone();
        }
        return;
      }
      // private topic
      if (msg.type === 'joined') {
        hostPubJwk = msg.hostPubJwk;
        try { aesKey = await deriveAesKey(myKeys!.pair.privateKey, hostPubJwk!); } catch { /* ignore */ }
        if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
        fireJoinedOnce(false);
        return;
      }
      if (msg.type === 'error') { if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; } notifyError(msg.msg); return; }
      if (msg.enc === 1 && aesKey) {
        try {
          const dec: any = await decryptJson(aesKey, msg);
          if (dec?.type === 'private') {
            const ek = (dec.data as any)?.escrowKey;
            if (typeof ek === 'string' && ek) myEscrowKeyB64 = ek;
            h.onPrivate(dec.data);
          }
        } catch { /* ignore */ }
      }
    });
    c.on('connect', sendJoin);
    if (c.connected) sendJoin();
  }

  /* ---------- host migration (guest side) ---------- */
  function onHostGone() {
    if (candidacy || migrating || engine || left) return;
    // NOTE (Coup M5): the old guard here ignored a RETAINED hostGone
    // received within 8s of the last state. That can only be "stale" in
    // the brief window where a successor is elected but has not yet
    // published its first state — and there candidacy self-cancels the
    // moment the successor's state/claim arrives. But a live will and a
    // graceful leave BOTH arrive with retain set on a resubscribe
    // (verified against aedes: live delivery retain=false, resubscribe
    // delivery retain=true), so the guard also swallowed genuine deaths
    // whenever the guest's own connection flapped: no migration, no
    // banner, buttons left enabled over a dead host and taps silently
    // lost. Any hostGone means no host has published a state since the
    // death (a live host's retained states overwrite it), so treat it
    // as a death.
    if (!lastPub || !myEscrowKeyB64) { notifyError('HOST_GONE'); return; }
    beginCandidacy();
  }

  function beginCandidacy() {
    if (candidacy || !client) return;
    candidacy = true;
    h.onStatus('STATUS_MIGRATING');
    claimsSeen.clear();
    latestSnap = null;
    client.subscribe(topic(roomCode, 'claim'), { qos: 1 });
    client.subscribe(topic(roomCode, 'snap'), { qos: 1 });
    // Rank among human candidates only: bots are host-driven and can
    // never claim, so counting them (bots seated before a guest joins)
    // only adds 2.5s of dead wait per bot before the guest promotes.
    const cands = (lastPub?.players ?? []).filter((p: any) => p.connected && !p.isHost && !p.isBot);
    const rank = Math.max(0, cands.findIndex((p: any) => p.id === myId));
    const myDelay = 5000 + rank * 2500;
    claimTimer = setTimeout(() => { void tryPromote(); }, myDelay);
    // Nobody could take over (e.g. the winner died too): surface the loss.
    setTimeout(() => { if (candidacy && !engine && !migrating) { candidacy = false; notifyError('HOST_GONE'); } }, myDelay + 15000);
  }

  async function tryPromote() {
    claimTimer = null;
    if (!candidacy || engine || migrating || left) return;
    const now = Date.now();
    client?.publish(topic(roomCode, 'claim'), JSON.stringify({ by: myId, ts: now }), { retain: true, qos: 1 });
    await new Promise(r => setTimeout(r, 700));
    if (!candidacy || engine || migrating || left) return; // a host resumed meanwhile
    const beaten = [...claimsSeen.values()].some(ts => ts <= now);
    if (beaten) { candidacy = false; return; } // an earlier claim won; stay guest
    if (!latestSnap || !myEscrowKeyB64) { candidacy = false; notifyError('HOST_GONE'); return; }
    await promote(latestSnap);
  }

  async function promote(snapEnc: any) {
    migrating = true;
    try {
      const key = await importRoomKey(myEscrowKeyB64);
      const dec: any = await decryptJson(key, snapEnc);
      const snap = JSON.parse(dec.data);
      const state = snap.state;
      const oldHostId = state.players.find((p: any) => p.isHost)?.id;
      myKeys = await generateKeys();
      roomKey = key; roomKeyB64 = myEscrowKeyB64;
      const Ctor = engineFor(gameId);
      if (!Ctor) { migrating = false; notifyError('GAME_NOT_SUPPORTED'); return; }
      const eng = new Ctor(state.roomCode || roomCode, makeHooks());
      eng.state = state;
      eng.state.players.forEach((p: any) => {
        if (p.id === myId) { p.isHost = true; p.connected = true; }
        else if (p.id === oldHostId) { p.isHost = false; }
      });
      // Spyfall H1: the old host's departure must run the engine's real
      // disconnect path — it reassigns the asker, cancels accusations
      // and final votes aimed at them, and drops them from reveal-ready.
      // The old code only flipped flags, so a dead asker held the table
      // forever. (isHost was cleared above so disconnect() cannot hand
      // the host role to someone else; I am already the host.)
      if (oldHostId && oldHostId !== myId) eng.disconnect(oldHostId);
      engine = eng; isHost = true; hostSince = Date.now();
      pubKeys.clear();
      Object.entries(snap.pubKeys || {}).forEach(([pid, jwk]) => pubKeys.set(pid, jwk as JsonWebKey));
      hostAes.clear();
      for (const [pid, jwk] of pubKeys) {
        if (pid === myId) continue;
        try { hostAes.set(pid, await deriveAesKey(myKeys.pair.privateKey, jwk)); } catch { /* rekeyed on their re-join */ }
      }
      eng.resumeTimers();
      // Swap transports: end the guest connection gracefully (its will is
      // discarded), reconnect with a HOST will, and serve.
      const old = client;
      try { old?.end(true); } catch { /* noop */ }
      makeExtra = () => ({ clientId: 'ct-h-' + myId + '-' + Math.random().toString(36).slice(2, 7),
        will: { topic: topic(roomCode, 'pub'), payload: JSON.stringify({ type: 'hostGone' }), retain: true, qos: 1 } as any });
      bindCurrent = () => { if (client) bindHost(client); };
      const r = await connectMqttRacePreferred(order, makeExtra, 1500, (c) => raceClients.push(c));
      raceClients = [];
      client = r.client; brokerIdx = r.idx;
      watchLifecycle(client);
      bindCurrent();
      candidacy = false;
      h.onPromoted?.();
      engine.broadcast();
      flushIntents(); // my own taps queued while hostless apply locally now
      client.publish(topic(roomCode, 'pub'), JSON.stringify({ type: 'migrated', by: myId }), { qos: 1 });
    } catch {
      notifyError('HOST_GONE');
    } finally { migrating = false; }
  }

  /** A returning old host steps aside: its room already has a successor. */
  async function standDown() {
    if (!engine || migrating) return;
    try { engine.dispose?.(); } catch { /* noop */ }
    engine = null; isHost = false; hostSince = 0;
    pubKeys.clear(); hostAes.clear();
    const old = client;
    try { old?.end(true); } catch { /* noop */ }
    client = null;
    await startClient(roomCode, myName, ++attemptSeq).catch(() => notifyError('NET_UNREACHABLE'));
  }

  async function startClient(code: string, name: string, att: number) {
    roomCode = code.toUpperCase().trim(); isHost = false; joinedFired = false; left = false;
    myName = name;
    order = brokerOrder(roomCode);
    if (!await resolveMyId(att)) return; // cancelled during the rejoin probe
    h.onStatus('STATUS_CONNECTING:' + roomCode);
    myKeys = await generateKeys();
    makeExtra = () => {
      willConn = nonce();
      return { clientId: 'ct-c-' + myId + '-' + Math.random().toString(36).slice(2, 7),
        will: { topic: topic(roomCode, 'in'), payload: JSON.stringify({ type: 'intent', playerId: myId, action: '__gone', conn: willConn }), qos: 1 } as any };
    };
    bindCurrent = () => { if (client) bindGuest(client); };
    // JOIN RACE (v40 — "bấm phát vào luôn"): connect to every broker in
    // the room's order in parallel and send the join on each one as soon
    // as it connects. Only the broker the host is on can answer 'joined'
    // (the reply is never retained, and no host listens on the others),
    // so the guest lands on the host's broker in ~1–2s — whether or not
    // that broker is first in the order. The old sequential walk + 12s
    // hop burned 12s+ on split-broker rooms (host and guest on different
    // networks reaching different brokers first).
    const rc = await raceJoin(att);
    if (att !== attemptSeq) { if (rc && 'client' in rc) { try { rc.client.end(true); } catch { /* noop */ } } return; } // cancelled mid-race
    if (!rc) { notifyError('HOST_UNREACHABLE'); return; }
    if ('error' in rc) { notifyError(rc.error); return; }
    client = rc.client; brokerIdx = rc.idx; willConn = rc.conn;
    // Long-lived bus: restore auto-reconnect (v29 voice regression).
    (client as any).options.reconnectPeriod = 2000;
    watchLifecycle(client);
    bindCurrent(); // re-joins with the winner's conn; the host answers 'joined' again
    armJoinTimer(att); // the re-join's reply has 12s; bindGuest clears it
  }

  /** (Re)arm the host-reply clock: 12s with no 'joined' reply, then the
   *  host is unreachable on every broker we tried. */
  function armJoinTimer(att: number) {
    if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
    joinTimer = setTimeout(() => { if (att === attemptSeq && !joinedFired && !left) notifyError('HOST_UNREACHABLE'); }, 12000);
  }

  /** Parallel join race (see startClient). Resolves the winning client
   *  (with its leave-will nonce), {error} when the host answers with a
   *  rejection (ROOM_FULL / GAME_STARTED), or null when no broker is
   *  reachable at all (NET_UNREACHABLE) or nobody answers in 12s
   *  (HOST_UNREACHABLE — the caller maps null to that). Loser clients are
   *  ended gracefully, so their leave-wills never fire. */
  function raceJoin(att: number): Promise<{ client: MqttClient; idx: number; conn: string } | { error: string } | null> {
    return new Promise((resolve) => {
      let done = false;
      let connected = 0;
      const clients: MqttClient[] = [];
      raceClients = clients;
      let replyTimer: ReturnType<typeof setTimeout> | null = null;
      const finish = (r: { client: MqttClient; idx: number; conn: string } | { error: string } | null) => {
        if (done) return; done = true;
        if (replyTimer) { clearTimeout(replyTimer); replyTimer = null; }
        if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
        for (const c of clients) {
          if (!r || !('client' in r) || c !== r.client) { try { c.removeAllListeners(); c.end(true); } catch { /* noop */ } }
        }
        raceClients = [];
        resolve(r);
      };
      const onClient = (c: MqttClient, idx: number, conn: string) => {
        if (done || att !== attemptSeq || left) { try { c.end(true); } catch { /* noop */ } return; }
        clients.push(c); connected++;
        if (!replyTimer) {
          // First join is out — the host has 12s to answer on any broker.
          replyTimer = setTimeout(() => finish(null), 12000);
          joinTimer = replyTimer; // cancelConnect / notifyError clear it
        }
        // Minimal race binding: only the private topic. We deliberately do
        // NOT subscribe to 'pub' yet — a stale retained state/hostGone on
        // a broker we don't end up using must not fail the join.
        c.subscribe(topic(roomCode, 'p/' + myId), { qos: 1 });
        c.on('message', (_t, payload) => {
          if (done || att !== attemptSeq) return;
          let msg: any; try { msg = JSON.parse(payload.toString()); } catch { return; }
          if (msg.type === 'joined') finish({ client: c, idx, conn });
          else if (msg.type === 'error') finish({ error: String(msg.msg || 'HOST_UNREACHABLE') });
        });
        c.publish(topic(roomCode, 'in'), JSON.stringify({
          type: 'join', clientId: myId, name: cleanName(myName), avatar: myAvatarId(), pubJwk: myKeys!.pubJwk, conn,
        }), { qos: 1 });
      };
      const extraFactory = () => { const opts = makeExtra!(); return { opts, tag: willConn }; };
      void connectMqttParallel(order, extraFactory, onClient).then(() => {
        if (done) return;
        if (connected === 0) finish({ error: 'NET_UNREACHABLE' });
      });
    });
  }

  const intent = (action: string, extra: object = {}) => {
    if (engine) {
      const me = engine.state.players.find((p: any) => p.id === myId);
      if (me) engine.handle(me, { action, ...extra });
    } else if (hostDown()) {
      // No host is serving (migrating, or my own link is down): the
      // publish would land on a broker nobody listens to. Queue it and
      // replay when a host is back — never silently swallow a tap.
      queueIntent(action, extra);
    } else {
      client?.publish(topic(roomCode, 'in'), JSON.stringify({ type: 'intent', playerId: myId, action, ...extra }), { qos: 1 });
    }
  };

  return {
    /** The MQTT broker this client is currently on (undefined when not
     *  connected / non-MQTT transport). Voice pins its bus to it (A9). */
    getBrokerUrl: () => (client && order.length ? order[brokerIdx] : undefined),
    createRoom(name: string) {
      if (starting || joinedFired) return;
      starting = true;
      const att = ++attemptSeq;
      startHost(name, att).catch(() => { if (att === attemptSeq) notifyError('NET_UNREACHABLE'); });
    },
    joinRoom(code: string, name: string) {
      if (starting || joinedFired) return;
      starting = true;
      const att = ++attemptSeq;
      startClient(code, name, att).catch(() => { if (att === attemptSeq) notifyError('NET_UNREACHABLE'); });
    },
    cancelConnect() {
      if (!starting) return; // only an in-flight create/join can be cancelled
      attemptSeq++; // the walk's late result is discarded by the stale-checks
      starting = false;
      left = true; // lifecycle watcher/failover stay down; next attempt resets it
      if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
      if (failoverTimer) { clearTimeout(failoverTimer); failoverTimer = null; }
      // A join race may be in flight (module `client` is still null):
      // drop its clients too, or they linger connected with live wills.
      for (const c of raceClients) { try { c.end(true); } catch { /* noop */ } }
      raceClients = [];
      for (const c of probeClients) { try { c.end(true); } catch { /* noop */ } }
      probeClients = [];
      pendingIntents = [];
      // A client may already be connected (guest waiting on the host's
      // 'joined' reply): drop it. We never got a player slot, so the
      // leave-will's __gone names a player the host never added — a no-op.
      if (client) { try { client.end(true); } catch { /* noop */ } client = null; }
      engine = null; joinedFired = false;
      h.onStatus('');
    },
    startGame: () => intent('startGame'),
    beginNight: () => intent('beginNight'),
    ready: () => intent('ready'),
    readyVote: () => intent('readyVote'),
    nightAction: (kind, targetId, extra) => intent(kind, { targetId, ...extra }),
    chat: (text) => intent('chat', { text }),
    wolfChat: (text) => intent('wolfChat', { text }),
    toVoting: () => intent('toVoting'),
    vote: (targetId) => intent('vote', { targetId }),
    playAgain: () => intent('playAgain'),
    kick: (targetId) => intent('kick', { targetId }),
    setDiscussion: (ms) => intent('setDiscussion', { ms }),
    leave() {
      left = true;
      // CT H3: a leave (or kick — the app calls leave() on KICKED) must
      // fully reset the join guards, or create/join silently no-ops
      // afterwards and the player can only come back via a reload.
      joinedFired = false; starting = false; pendingIntents = [];
      // No session state may leak into the next room: a stale lastPub
      // would rank a dead room's players for candidacy, and a stale
      // escrow key would let onHostGone migrate a room we never joined.
      lastPub = null; myEscrowKeyB64 = ''; candidacy = false;
      latestSnap = null; claimsSeen.clear();
      roomKey = null; roomKeyB64 = ''; hostAes.clear(); pubKeys.clear(); playerConn.clear();
      hostPubJwk = null; aesKey = null; hostSince = 0;
      if (claimTimer) { clearTimeout(claimTimer); claimTimer = null; }
      if (failoverTimer) { clearTimeout(failoverTimer); failoverTimer = null; }
      for (const c of raceClients) { try { c.end(true); } catch { /* noop */ } }
      raceClients = [];
      for (const c of probeClients) { try { c.end(true); } catch { /* noop */ } }
      probeClients = [];
      try {
        if (engine) {
          client?.publish(topic(roomCode, 'pub'), JSON.stringify({ type: 'hostGone' }), { retain: true, qos: 1 });
          client?.end(true);
        } else if (client?.connected) {
          // A graceful DISCONNECT discards the will, so announce the leave
          // explicitly first — otherwise the host keeps a ghost player.
          client.publish(topic(roomCode, 'in'), JSON.stringify({ type: 'intent', playerId: myId, action: '__gone', conn: willConn }), { qos: 1 });
          const c = client;
          setTimeout(() => { try { c.end(true); } catch { /* noop */ } }, 350);
        } else {
          client?.end(true);
        }
      } catch { /* noop */ }
      engine = null; client = null;
    },
  };
}

