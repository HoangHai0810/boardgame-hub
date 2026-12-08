// Authoritative host engine — the SAME rules as games/skull/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each
// transport must deliver them ONLY to that player (PeerJS: their data
// channel. MQTT: their ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Skull from Uno or Ma Sói.
//
// Bots (games/skull/bots.ts) live inside the engine: the host adds them
// in the lobby, they read the state directly (public record + own hand
// and own stack only) and act through the same validated logic
// functions as humans. Skull bots are stateless — no cross-round
// memory — because no public signal predicts an opponent's top disc.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  ante, anteRandom, place, challenge, raiseBid, passBid, flip, chooseLose,
  autoStep, addBot, removeBot, startError,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/skull/logic';
import {
  botAnte, botPlaceDecision, botBidRespond, botRaiseAmount,
  botFlipTarget, botChooseLose,
} from '../../../../games/skull/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Skull';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** The turn clock, tracked apart from bot timers: re-arming the clock
   *  must not wipe bot decisions already counting down. */
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bot actions already scheduled (one key per decision). driveBots()
   *  re-runs after every broadcast, so without this a bot would collect
   *  a new timer on every state change. */
  private botPending = new Set<string>();
  private botPhaseKey = '';
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    this.botPending.clear();
  }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Broadcast + re-arm the turn timer. The clock arms first; the
   *  broadcast's driveBots() then schedules every bot action owed. */
  private sync() {
    this.armTurnTimer();
    this.broadcast();
  }
  /** Schedule one bot decision (guarded by botPending). The delay is
   *  human-like on purpose: an instant bot betrays that it is a bot. */
  private scheduleBot(key: string, ms: number, fn: () => void) {
    if (this.botPending.has(key)) return;
    this.botPending.add(key);
    this.later(ms, () => { this.botPending.delete(key); fn(); });
  }
  private botDelay(min: number, spread: number) { return min + Math.random() * spread; }

  /** Make sure every bot that owes an action has one scheduled. Called
   *  after every broadcast. The phase key names the open decision
   *  window, so bots in one window count down in parallel; stale timers
   *  re-validate and no-op. */
  private driveBots() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    const phaseKey = `${s.roundNo}:${s.stage ?? ''}:${s.turnId ?? ''}:${s.challengerId ?? ''}:${s.bid?.amount ?? ''}:${s.flipsDone}:${s.anted.length}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    const bots = s.players.filter(p => p.isBot && p.connected && !p.eliminated);
    if (!bots.length) return;
    if (s.stage === 'ante') {
      for (const b of bots) {
        if (s.anted.includes(b.id)) continue;
        this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(900, 1400), () => this.botAnteNow(b));
      }
    } else if (s.stage === 'place' && s.turnId) {
      const b = bots.find(p => p.id === s.turnId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1100, 1600), () => this.botPlaceNow(b));
    } else if (s.stage === 'bid' && s.turnId) {
      const b = bots.find(p => p.id === s.turnId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1000, 1800), () => this.botBidNow(b));
    } else if (s.stage === 'flip' && s.challengerId) {
      const b = bots.find(p => p.id === s.challengerId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1100, 900), () => this.botFlipNow(b));
    } else if (s.stage === 'chooseLose' && s.challengerId) {
      const b = bots.find(p => p.id === s.challengerId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(900, 900), () => this.botChooseLoseNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open window first, so a
   * timer that outlived its window no-ops instead of acting stale. */
  private botAnteNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'ante' || s.anted.includes(b.id)) return;
    const d = botAnte(s, b);
    if (d && ante(s, b, d.id)) { this.sync(); return; }
    // Defensive: a bot must never stall the table.
    autoStep(s);
    this.sync();
  }
  private botPlaceNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'place' || s.turnId !== b.id) return;
    const dec = botPlaceDecision(s, b);
    let ok = false;
    if (dec.kind === 'place') ok = place(s, b, dec.discId);
    else ok = challenge(s, b, dec.amount);
    if (ok) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botBidNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'bid' || s.turnId !== b.id) return;
    let ok = false;
    if (botBidRespond(s, b) === 'raise') ok = raiseBid(s, b, botRaiseAmount(s, b));
    else ok = passBid(s, b);
    if (ok) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botFlipNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'flip' || s.challengerId !== b.id) return;
    const target = botFlipTarget(s, b);
    if (target && flip(s, b, target)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botChooseLoseNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'chooseLose' || s.challengerId !== b.id) return;
    const id = botChooseLose(s, b);
    if (id && chooseLose(s, b, id)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }

  private armTurnTimer() {
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    const s = this.state;
    if (s.phase !== 'playing' || !s.turnEndsAt) return;
    const ms = Math.max(0, s.turnEndsAt - Date.now());
    this.turnTimer = setTimeout(() => {
      if (this.state.phase !== 'playing') return;
      autoStep(this.state);
      this.sync();
    }, ms);
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], points: 0, eliminated: false, avatar };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  turn deadline lives in the state itself, so the successor engine
   *  simply re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === 'playing') {
      this.armTurnTimer();
      this.driveBots();
    }
  }
  /** Stop a superseded engine (its room migrated to a successor host). */
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ turnSeconds: number }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        this.broadcast();
        break;
      }
      case 'addBot': {
        if (!player.isHost || s.phase !== 'lobby') return;
        if (addBot(s)) this.broadcast();
        break;
      }
      case 'removeBot': {
        if (!player.isHost || s.phase !== 'lobby' || !msg.targetId) return;
        if (removeBot(s, String(msg.targetId))) this.broadcast();
        break;
      }
      case 'startGame': {
        if (!player.isHost) return;
        if (s.phase !== 'lobby' && s.phase !== 'results') return;
        if (startError(s)) return;
        this.clear();
        startGame(s);
        this.sync();
        break;
      }
      case 'ante':
        if (msg.discId && ante(s, player, String(msg.discId))) this.sync();
        break;
      case 'place':
        if (msg.discId && place(s, player, String(msg.discId))) this.sync();
        break;
      case 'challenge':
        if (typeof msg.amount === 'number' && challenge(s, player, msg.amount)) this.sync();
        break;
      case 'raiseBid':
        if (typeof msg.amount === 'number' && raiseBid(s, player, msg.amount)) this.sync();
        break;
      case 'passBid':
        if (passBid(s, player)) this.sync();
        break;
      case 'flip':
        if (msg.targetId && flip(s, player, String(msg.targetId))) this.sync();
        break;
      case 'chooseLose':
        if (msg.discId && chooseLose(s, player, String(msg.discId))) this.sync();
        break;
      case 'chat': {
        const now = Date.now();
        if (now - (this.lastChat.get(player.id) ?? 0) < 400) return;
        this.lastChat.set(player.id, now);
        const text = String(msg.text ?? '').replace(/[<>]/g, '').trim().slice(0, 300);
        if (text) { s.chat.push({ fromId: player.id, fromName: player.name, text, ts: now }); this.broadcast(); }
        break;
      }
      case 'kick': {
        if (!player.isHost || s.phase !== 'lobby' || !msg.targetId || msg.targetId === player.id) break;
        const target = s.players.find(p => p.id === msg.targetId);
        if (!target || target.isHost) break;
        s.players = s.players.filter(p => p.id !== target.id);
        this.hooks.sendError?.(target.id, 'KICKED');
        this.broadcast();
        break;
      }
      case 'playAgain':
        if (player.isHost && s.phase === 'results') {
          s.phase = 'lobby'; s.stage = null; s.stacks = {}; s.flipped = []; s.anted = [];
          s.firstPlayerId = null; s.turnId = null; s.bid = null; s.passedBid = [];
          s.challengerId = null; s.flipsDone = 0; s.pendingSkullOwnerId = null;
          s.roundNo = 0; s.rounds = []; s.winnerId = null; s.turnEndsAt = null;
          s.players.forEach(p => { p.hand = []; p.points = 0; p.eliminated = false; });
          this.broadcast();
        }
        break;
    }
  }
  disconnect(playerId: string) {
    const s = this.state; const p = s.players.find(x => x.id === playerId); if (!p || p.isBot) return;
    p.connected = false;
    if (s.phase === 'lobby' || s.phase === 'results') {
      s.players = s.players.filter(x => x.id !== playerId);
      if (s.players.length && !s.players.some(x => x.isHost)) {
        // Host succession prefers a human: a bot seated before the
        // guest must never inherit the host flag (it cannot press
        // start for the table).
        const next = s.players.find(x => !x.isBot) ?? s.players[0];
        next.isHost = true;
      }
    } else if (p.isHost) {
      const next = s.players.find(x => x.connected && !x.isBot && x.id !== playerId)
        ?? s.players.find(x => x.connected && x.id !== playerId);
      if (next) s.players.forEach(x => { x.isHost = x.id === next.id; });
    }
    // A disconnected player never holds the table: an open action of
    // theirs resolves to its default at once (a later round auto-antes
    // them in newRound).
    if (s.phase === 'playing') {
      if (s.stage === 'ante' && !s.anted.includes(playerId)) {
        anteRandom(s, p);
      } else if (s.turnId === playerId
        || (s.stage === 'flip' && s.challengerId === playerId)
        || (s.stage === 'chooseLose' && s.challengerId === playerId)) {
        autoStep(s);
      }
    }
    this.sync();
  }
  canAcceptJoin(playerId: string): 'ok' | 'started' | 'full' {
    if (this.state.players.some(p => p.id === playerId)) return 'ok';
    if (this.state.phase !== 'lobby') return 'started';
    if (this.state.players.length >= MAX_PLAYERS) return 'full';
    return 'ok';
  }
}
