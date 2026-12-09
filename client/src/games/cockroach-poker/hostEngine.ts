// Authoritative host engine — the SAME rules as
// games/cockroach-poker/logic.ts, run by the host player's browser in
// the peer/bus transports. All validation happens here; clients only
// send intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their
// ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Cockroach Poker from Uno or Ma Sói.
//
// Bots (games/cockroach-poker/bots.ts) live inside the engine: the host
// adds them in the lobby, they read the state directly (public record +
// own hand, plus a card they peeked at — exactly what a human in their
// seat would know) and act through the same validated logic functions
// as humans. Cockroach Poker bots are stateless — no cross-round
// memory — because no public signal predicts an opponent's hidden
// cards.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  offer, judge, peek, passOn, autoStep, addBot, removeBot, startError,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/cockroach-poker/logic';
import {
  botOffer, botDecide, botPassOn,
} from '../../../../games/cockroach-poker/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Poker Gián';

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
    const phaseKey = `${s.roundNo}:${s.stage ?? ''}:${s.turnId ?? ''}:${s.current?.giverId ?? ''}:${s.current?.recipientId ?? ''}:${(s.current?.seenBy ?? []).length}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    const bots = s.players.filter(p => p.isBot && p.connected);
    if (!bots.length || !s.turnId) return;
    const b = bots.find(p => p.id === s.turnId);
    if (!b) return;
    if (s.stage === 'offer') {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1100, 1500), () => this.botOfferNow(b));
    } else if (s.stage === 'decide') {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1200, 1800), () => this.botDecideNow(b));
    } else if (s.stage === 'pass') {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1000, 1200), () => this.botPassOnNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open window first, so a
   * timer that outlived its window no-ops instead of acting stale. */
  private botOfferNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'offer' || s.turnId !== b.id) return;
    const o = botOffer(s, b);
    if (o && offer(s, b, o.cardId, o.targetId, o.claim)) { this.sync(); return; }
    // Defensive: a bot must never stall the table.
    autoStep(s);
    this.sync();
  }
  private botDecideNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'decide' || s.turnId !== b.id) return;
    const d = botDecide(s, b);
    let ok = false;
    if (d.kind === 'judge') ok = judge(s, b, d.guess);
    else ok = peek(s, b);
    if (ok) { this.sync(); return; }
    autoStep(s);
    this.sync();
  }
  private botPassOnNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'pass' || s.turnId !== b.id) return;
    // The bot peeked, so it knows the card's kind — the host hands it
    // over exactly as a human in that seat would see it after peeking.
    const po = botPassOn(s, b, s.current?.card.kind ?? null);
    if (po && passOn(s, b, po.targetId, po.claim)) { this.sync(); return; }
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
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], display: [], avatar };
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
      case 'offer':
        if (msg.cardId && msg.targetId && typeof msg.claim === 'string'
          && offer(s, player, String(msg.cardId), String(msg.targetId), msg.claim)) this.sync();
        break;
      case 'judge':
        if (typeof msg.guess === 'boolean' && judge(s, player, msg.guess)) this.sync();
        break;
      case 'peek':
        if (peek(s, player)) this.sync();
        break;
      case 'passOn':
        if (msg.targetId && typeof msg.claim === 'string'
          && passOn(s, player, String(msg.targetId), msg.claim)) this.sync();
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
          s.phase = 'lobby'; s.stage = null; s.current = null; s.setAside = [];
          s.lastReveal = null; s.loserId = null; s.winnerIds = [];
          s.turnId = null; s.turnEndsAt = null;
          s.roundNo = 0; s.rounds = [];
          s.players.forEach(p => { p.hand = []; p.display = []; });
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
    // theirs resolves to its default at once.
    if (s.phase === 'playing' && s.turnId === playerId) {
      autoStep(s);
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
