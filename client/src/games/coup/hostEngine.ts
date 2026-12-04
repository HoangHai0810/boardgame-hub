// Authoritative host engine — the SAME rules as games/coup/logic.ts, run
// by the host player's browser in the peer/bus transports. All validation
// happens here; clients only send intents. Private snapshots leave the
// engine only through sendPriv(playerId, ...) — each transport must
// deliver them ONLY to that player (PeerJS: their data channel. MQTT:
// their ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Coup from Uno or Ma Sói.
//
// Bots (games/coup/bots.ts) live inside the engine: the host adds them
// in the lobby, they read the state directly (public record + own hand
// only) and act through the same validated logic functions as humans.
// The claim ledger is updated on every broadcast before bots are driven;
// the state feed retains 128 entries so the ledger also rebuilds whole
// after a host migration (the public view still ships only 8).
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  declareAction, respond, respondBlockWindow, respondBlock, chooseLose,
  chooseExchange, autoStep, advanceTurn, markPassed,
  addBot, removeBot, canBlock,
  legalActions, MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/coup/logic';
import {
  BotMemory, createBotMemory, updateBotMemory,
  botDeclare, botRespond, botBlock, botChallengeBlock, botChooseLose, botChooseExchange,
} from '../../../../games/coup/bots';
import type { ActionKind, CharKind } from '../../../../games/coup/logic';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  /** Out-of-band error signal to one player (e.g. 'KICKED'). Optional. */
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Coup';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** The turn clock, tracked apart from bot timers: re-arming the clock
   *  must not wipe bot decisions already counting down, or a 5-bot
   *  response window would serialise into a long wait. */
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bot actions already scheduled (one key per decision). driveBots()
   *  re-runs after every broadcast, so without this a bot would collect
   *  a new timer on every state change. */
  private botPending = new Set<string>();
  private botPhaseKey = '';
  /** Public-record claim ledger shared by the bots (each bot combines
   *  it with its own hand; the ledger itself holds no secrets). */
  private botMemory: BotMemory = createBotMemory();
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    this.botPending.clear();
  }
  broadcast() {
    updateBotMemory(this.botMemory, this.state);
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Broadcast + re-arm the turn timer (the only timer Coup has). The
   *  clock arms first; the broadcast's driveBots() then schedules every
   *  bot action owed. */
  private sync() {
    this.armTurnTimer();
    this.broadcast();
  }
  /** Schedule one bot decision (guarded by botPending). The delay is
   *  human-like on purpose: an instant bot betrays that it is a bot,
   *  and the human keeps a real chance to challenge or block first. */
  private scheduleBot(key: string, ms: number, fn: () => void) {
    if (this.botPending.has(key)) return;
    this.botPending.add(key);
    this.later(ms, () => { this.botPending.delete(key); fn(); });
  }
  private botDelay(min: number, spread: number) { return min + Math.random() * spread; }

  /** Make sure every bot that owes an action has one scheduled. Called
   *  after every broadcast. The phase key names the open decision
   *  window (not who has passed), so bots in one window count down in
   *  parallel; stale timers re-validate and no-op. */
  private driveBots() {
    const s = this.state;
    const pending = s.pending;
    const windowId = !pending ? 'declare'
      : pending.stage === 'respond' || pending.stage === 'blockWindow'
        ? `${pending.action.actorId}:${pending.action.kind}:${pending.action.targetId ?? ''}`
        : pending.stage === 'blockRespond'
          ? `${pending.blockerId}:${pending.blockChar}`
          : pending.stage === 'chooseLose' ? pending.playerId : pending.actorId;
    const phaseKey = `${s.round}:${s.turn ?? ''}:${pending?.stage ?? ''}:${windowId}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    if (s.phase !== 'playing') return;
    const bots = s.players.filter(p => p.isBot && p.connected && !p.eliminated);
    if (!bots.length) return;
    if (!pending) {
      const b = bots.find(p => p.id === s.turn);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1200, 1600), () => this.botDeclareNow(b));
    } else if (pending.stage === 'respond') {
      // Fully random delays (no seat stagger): the first challenge or
      // block wins the window, and seat-ordered timers would hand that
      // race to the earliest seat every time.
      for (const b of bots) {
        if (b.id === pending.action.actorId || pending.passed.includes(b.id)) continue;
        this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1000, 1800), () => this.botRespondNow(b));
      }
    } else if (pending.stage === 'blockWindow') {
      for (const b of bots) {
        if (pending.passed.includes(b.id) || !canBlock(s, b, pending.action)) continue;
        this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1000, 1800), () => this.botBlockWindowNow(b));
      }
    } else if (pending.stage === 'blockRespond') {
      for (const b of bots) {
        if (b.id === pending.blockerId || pending.passed.includes(b.id)) continue;
        this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1000, 1800), () => this.botBlockRespondNow(b));
      }
    } else if (pending.stage === 'chooseLose') {
      const b = bots.find(p => p.id === pending.playerId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(900, 900), () => this.botChooseLoseNow(b));
    } else if (pending.stage === 'exchange') {
      const b = bots.find(p => p.id === pending.actorId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(1200, 1200), () => this.botExchangeNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open window first, so a
   * timer that outlived its window no-ops instead of acting stale. */
  private botDeclareNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.pending !== null || s.turn !== b.id) return;
    const d = botDeclare(s, b, this.botMemory);
    if (declareAction(s, b, d.kind, d.targetId)) { this.sync(); return; }
    // Defensive: botDeclare only returns legal actions, but a bot must
    // never stall the table — fall back to the timeout default.
    autoStep(s);
    this.sync();
  }
  private botRespondNow(b: Player) {
    const s = this.state;
    const pending = s.pending;
    if (s.phase !== 'playing' || pending?.stage !== 'respond') return;
    if (b.id === pending.action.actorId || pending.passed.includes(b.id)) return;
    let ok = false;
    if (botRespond(s, b, this.botMemory) === 'challenge') {
      ok = respond(s, b, 'challenge');
    } else {
      const blockChar = botBlock(s, b, this.botMemory);
      ok = blockChar ? respond(s, b, 'block', blockChar) : respond(s, b, 'pass');
    }
    if (ok) this.sync(); else this.driveBots();
  }
  private botBlockWindowNow(b: Player) {
    const s = this.state;
    const pending = s.pending;
    if (s.phase !== 'playing' || pending?.stage !== 'blockWindow') return;
    if (pending.passed.includes(b.id) || !canBlock(s, b, pending.action)) return;
    const blockChar = botBlock(s, b, this.botMemory);
    const ok = blockChar ? respondBlockWindow(s, b, 'block', blockChar) : respondBlockWindow(s, b, 'pass');
    if (ok) this.sync(); else this.driveBots();
  }
  private botBlockRespondNow(b: Player) {
    const s = this.state;
    const pending = s.pending;
    if (s.phase !== 'playing' || pending?.stage !== 'blockRespond') return;
    if (b.id === pending.blockerId || pending.passed.includes(b.id)) return;
    const ok = respondBlock(s, b, botChallengeBlock(s, b, this.botMemory));
    if (ok) this.sync(); else this.driveBots();
  }
  private botChooseLoseNow(b: Player) {
    const s = this.state;
    const pending = s.pending;
    if (s.phase !== 'playing' || pending?.stage !== 'chooseLose' || pending.playerId !== b.id) return;
    if (chooseLose(s, b, botChooseLose(s, b, this.botMemory))) this.sync();
    else { autoStep(s); this.sync(); }
  }
  private botExchangeNow(b: Player) {
    const s = this.state;
    const pending = s.pending;
    if (s.phase !== 'playing' || pending?.stage !== 'exchange' || pending.actorId !== b.id) return;
    if (chooseExchange(s, b, botChooseExchange(s, b, this.botMemory))) this.sync();
    else { autoStep(s); this.sync(); }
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
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], revealed: [], coins: 0, eliminated: false, avatar };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  turn deadline lives in the state itself, so the successor engine
   *  simply re-schedules whatever the dead host had pending. The claim
   *  ledger rebuilds from the state feed (128 entries — a full round). */
  resumeTimers() {
    if (this.state.phase === 'playing') {
      updateBotMemory(this.botMemory, this.state);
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
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90) s.config.turnSeconds = c.turnSeconds;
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
        if (s.players.filter(p => p.connected).length < MIN_PLAYERS) return;
        this.clear();
        startGame(s);
        this.sync();
        break;
      }
      // Turn actions arrive as top-level actions (the transports forward
      // nightAction(kind) verbatim — see transport/net.ts).
      case 'declareAction':
        if (typeof msg.kind === 'string' && declareAction(s, player, msg.kind as ActionKind, msg.targetId)) this.sync();
        break;
      case 'respond':
        if (typeof msg.move === 'string' && respond(s, player, msg.move, msg.blockChar as CharKind | undefined)) this.sync();
        break;
      case 'respondBlockWindow':
        if (typeof msg.move === 'string' && respondBlockWindow(s, player, msg.move, msg.blockChar as CharKind | undefined)) this.sync();
        break;
      case 'respondBlock':
        if (typeof msg.move === 'string' && respondBlock(s, player, msg.move)) this.sync();
        break;
      case 'chooseLose':
        if (msg.cardId && chooseLose(s, player, msg.cardId)) this.sync();
        break;
      case 'chooseExchange':
        if (Array.isArray(msg.keepCardIds) && chooseExchange(s, player, msg.keepCardIds)) this.sync();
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
          s.phase = 'lobby'; s.turn = null; s.turnEndsAt = null; s.pending = null;
          s.winner = null; s.eliminationOrder = []; s.feed = [];
          s.players.forEach(p => { p.hand = []; p.revealed = []; p.coins = 0; p.eliminated = false; });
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
    // A disconnected player never holds the table: an open choice of
    // theirs resolves to its default at once; in a response window they
    // count as passed; if it was their turn to act, the turn passes.
    if (s.phase === 'playing') {
      const pending = s.pending;
      if ((pending?.stage === 'chooseLose' && pending.playerId === playerId)
        || (pending?.stage === 'exchange' && pending.actorId === playerId)) {
        autoStep(s);
      } else if (pending?.stage === 'respond' || pending?.stage === 'blockWindow' || pending?.stage === 'blockRespond') {
        markPassed(s, playerId);
      }
      if (s.turn === playerId && s.pending === null) advanceTurn(s);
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

// Re-exported so GameApp can mirror the engine's legality in the UI
// (the engine still enforces everything; this only dims buttons).
export { legalActions };
