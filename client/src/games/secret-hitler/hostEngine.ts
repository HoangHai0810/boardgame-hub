// Authoritative host engine — the SAME rules as
// games/secret-hitler/logic.ts, run by the host player's browser in
// the peer/bus transports. All validation happens here; clients only
// send intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their ECDH-encrypted
// topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Secret Hitler from Uno or Ma Sói.
import {
  GameState, Player, createGame, startGame, startError, publicState, privateState,
  nominate, vote, presidentDiscard, chancellorDiscard, requestVeto, answerVeto,
  usePower, autoStep, markVoted, addBot, removeBot,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/secret-hitler/logic';
import {
  botNominate, botVote, botPresidentDiscard, botChancellorDiscard,
  botRequestVeto, botAnswerVeto, botPowerTarget,
} from '../../../../games/secret-hitler/bots';
import type { VoteChoice, Power } from '../../../../games/secret-hitler/logic';

export type Pub = ReturnType<typeof publicState> & {
  /** Session game counter for the results "Ván N" label (2026-12-02
   *  redesign). Additive host-side field — logic.ts untouched; the
   *  counter rides on the state object so host migration keeps it. */
  sessionGame: number;
};
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Hitler';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** Bot actions already scheduled (one key per decision). driveBots()
   *  re-runs after every broadcast, so without this a bot would collect
   *  a new timer on every state change. Keys are scoped to the round /
   *  stage, so a fresh decision always gets a fresh key. */
  private botPending = new Set<string>();
  private botPhaseKey = '';
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() { this.timers.forEach(clearTimeout); this.timers = []; this.botPending.clear(); }
  broadcast() {
    const pub: Pub = { ...publicState(this.state), sessionGame: (this.state as { sessionGame?: number }).sessionGame ?? 1 };
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Broadcast + re-arm the phase timer (the only timer this game has).
   *  The phase timer arms first: arming clears pending timers, and the
   *  broadcast's driveBots() then re-schedules every bot action owed. */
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
   *  after every broadcast, so a bot whose timer was wiped by a phase
   *  transition is simply re-scheduled. */
  private driveBots() {
    const s = this.state;
    const phaseKey = `${s.phase}:${s.stage ?? ''}:${s.roundNo}:${s.tracker}:${s.liberalEnacted}:${s.fascistEnacted}:${s.vetoRequested}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    if (s.phase !== 'playing') return;
    const bots = s.players.filter(p => p.isBot && p.connected);
    if (!bots.length) return;
    if (s.stage === 'nominate') {
      const b = bots.find(p => p.id === s.presidentId);
      if (b) this.scheduleBot(`nominate:${s.roundNo}:${b.id}`, this.botDelay(1600, 1600), () => this.botNominateNow(b));
    } else if (s.stage === 'vote') {
      for (const b of bots) {
        if (!b.alive || s.votes[b.id]) continue;
        this.scheduleBot(`vote:${s.roundNo}:${b.id}`, this.botDelay(1200, 2200), () => this.botVoteNow(b));
      }
    } else if (s.stage === 'presidentDiscard') {
      const b = bots.find(p => p.id === s.presidentId);
      if (b) this.scheduleBot(`presDiscard:${s.roundNo}:${b.id}`, this.botDelay(1400, 1400), () => this.botPresDiscardNow(b));
    } else if (s.stage === 'chancellorDiscard') {
      const b = bots.find(p => p.id === s.chancellorId);
      if (b) this.scheduleBot(`chancDiscard:${s.roundNo}:${b.id}`, this.botDelay(1400, 1400), () => this.botChancDiscardNow(b));
    } else if (s.stage === 'veto') {
      const b = bots.find(p => p.id === s.presidentId);
      if (b) this.scheduleBot(`veto:${s.roundNo}:${b.id}`, this.botDelay(1400, 1400), () => this.botVetoNow(b));
    } else if (s.stage === 'power') {
      const b = bots.find(p => p.id === s.presidentId);
      if (b) this.scheduleBot(`power:${s.roundNo}:${s.pendingPower}:${b.id}`, this.botDelay(1800, 1800), () => this.botPowerNow(b));
    }
  }

  /** One bot action, run through the same validated logic a human's
   *  tap goes through. */
  private botNominateNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'nominate' || s.presidentId !== b.id) return;
    const pick = botNominate(s, b, privateState(s, b));
    if (pick && nominate(s, b, pick)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botVoteNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'vote' || s.votes[b.id]) return;
    if (vote(s, b, botVote(s, b, privateState(s, b)))) this.sync();
  }
  private botPresDiscardNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'presidentDiscard' || s.presidentId !== b.id) return;
    const idx = botPresidentDiscard(s, b, privateState(s, b));
    if (presidentDiscard(s, b, idx)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botChancDiscardNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'chancellorDiscard' || s.chancellorId !== b.id) return;
    const priv = privateState(s, b);
    if (botRequestVeto(s, b, priv) && requestVeto(s, b)) { this.sync(); return; }
    const idx = botChancellorDiscard(s, b, priv);
    if (chancellorDiscard(s, b, idx)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botVetoNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'veto' || s.presidentId !== b.id) return;
    const agree = botAnswerVeto(s, b, privateState(s, b));
    if (answerVeto(s, b, agree)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botPowerNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'power' || s.presidentId !== b.id || !s.pendingPower) return;
    const power: Power = s.pendingPower;
    const target = botPowerTarget(s, b, privateState(s, b), power);
    if (usePower(s, b, power, target ?? undefined)) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private armTurnTimer() {
    this.clear();
    const s = this.state;
    if (s.phase !== 'playing' || !s.turnEndsAt) return;
    const ms = Math.max(0, s.turnEndsAt - Date.now());
    this.later(ms, () => {
      if (this.state.phase !== 'playing') return;
      autoStep(this.state);
      this.sync();
    });
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    p = { id, name: cleanName(name), isHost, connected: true, role: null, alive: true, avatar };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  phase deadline lives in the state itself, so the successor engine
   *  simply re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === 'playing') { this.armTurnTimer(); this.driveBots(); }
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
        const st = this.state as { sessionGame?: number };
        st.sessionGame = (st.sessionGame ?? 0) + 1;
        startGame(s);
        this.sync();
        break;
      }
      case 'nominate':
        if (msg.targetId && nominate(s, player, String(msg.targetId))) this.sync();
        break;
      case 'vote':
        if ((msg.choice === 'ja' || msg.choice === 'nein') && vote(s, player, msg.choice as VoteChoice)) this.sync();
        break;
      case 'presidentDiscard':
        if (typeof msg.index === 'number' && presidentDiscard(s, player, msg.index)) this.sync();
        break;
      case 'chancellorDiscard':
        if (typeof msg.index === 'number' && chancellorDiscard(s, player, msg.index)) this.sync();
        break;
      case 'requestVeto':
        if (requestVeto(s, player)) this.sync();
        break;
      case 'answerVeto':
        if (typeof msg.agree === 'boolean' && answerVeto(s, player, msg.agree)) this.sync();
        break;
      case 'usePower':
        if (msg.power && usePower(s, player, msg.power as Power, msg.targetId ? String(msg.targetId) : undefined)) this.sync();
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
          s.phase = 'lobby'; s.stage = null; s.presidentId = null; s.chancellorId = null;
          s.candidateId = null; s.lastPresidentId = null; s.lastChancellorId = null;
          s.specialReturnTo = null; s.liberalEnacted = 0; s.fascistEnacted = 0;
          s.deck = []; s.discardPile = []; s.tracker = 0; s.votes = {};
          s.presidentHand = []; s.chancellorHand = []; s.passedPolicies = [];
          s.vetoRequested = false; s.vetoRefused = false; s.pendingPower = null;
          s.investigated = []; s.investigations = {}; s.lastPower = null;
          s.records = []; s.feed = []; s.winner = null; s.winReason = null;
          s.roundNo = 0; s.turnEndsAt = null;
          s.players.forEach(p => { p.role = null; p.alive = true; });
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
    // A disconnected player never holds the table: their open choice
    // resolves to its default at once.
    if (s.phase === 'playing') {
      if (s.stage === 'vote') markVoted(s, playerId);
      else if (s.stage === 'nominate' && s.presidentId === playerId) autoStep(s);
      else if (s.stage === 'presidentDiscard' && s.presidentId === playerId) autoStep(s);
      else if (s.stage === 'chancellorDiscard' && s.chancellorId === playerId) autoStep(s);
      else if (s.stage === 'veto' && s.presidentId === playerId) autoStep(s);
      else if (s.stage === 'power' && s.presidentId === playerId) autoStep(s);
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
