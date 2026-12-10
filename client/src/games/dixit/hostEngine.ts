// Authoritative host engine — the SAME rules as games/dixit/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each transport
// must deliver them ONLY to that player (PeerJS: their data channel.
// MQTT: their ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Dixit from Uno or Ma Sói.
//
// Bots (games/dixit/bots.ts) live inside the engine: the host adds them
// in the lobby, they read the state directly (public record + own hand,
// plus the tags of face-up table cards — exactly what a human in their
// seat would see) and act through the same validated logic functions
// as humans. Dixit bots are stateless — no cross-round memory —
// because no public signal predicts an opponent's hidden cards.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  clue, submit, vote, continueRound, autoStep, addBot, removeBot,
  startError, skipStoryteller, pendingSubmitters, pendingVoters,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/dixit/logic';
import {
  botClue, botSubmit, botVote,
} from '../../../../games/dixit/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Dixit';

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
  /** The host browser's UI language — bot clues and timeout clues are
   *  given in this language (tags exist in VI and EN). */
  private hostLang(): 'vi' | 'en' {
    try {
      const l = typeof localStorage !== 'undefined' ? localStorage.getItem('ct_lang') : null;
      return l === 'en' ? 'en' : 'vi';
    } catch { return 'vi'; }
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
   *  after every broadcast. Unlike single-actor games, the submit and
   *  vote stages owe actions from SEVERAL bots at once, so each pending
   *  bot gets its own timer. The phase key names the open decision
   *  window (including how many have already acted), so bots in one
   *  window count down in parallel; stale timers re-validate and
   *  no-op. */
  private driveBots() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    const submitted = Object.keys(s.submissions).length;
    const voted = Object.keys(s.votes).length;
    const phaseKey = `${s.roundNo}:${s.stage ?? ''}:${s.storytellerId ?? ''}:${submitted}:${voted}:${s.clue ? 1 : 0}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    const bots = s.players.filter(p => p.isBot && p.connected);
    if (!bots.length) return;
    if (s.stage === 'clue') {
      const b = bots.find(p => p.id === s.storytellerId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}:clue`, this.botDelay(1400, 1600), () => this.botClueNow(b));
    } else if (s.stage === 'submit') {
      for (const b of pendingSubmitters(s).filter(p => p.isBot)) {
        this.scheduleBot(`${phaseKey}:${b.id}:submit`, this.botDelay(1200, 1800), () => this.botSubmitNow(b));
      }
    } else if (s.stage === 'vote') {
      for (const b of pendingVoters(s).filter(p => p.isBot)) {
        this.scheduleBot(`${phaseKey}:${b.id}:vote`, this.botDelay(1400, 2000), () => this.botVoteNow(b));
      }
    } else if (s.stage === 'reveal') {
      const b = bots.find(p => p.id === s.storytellerId);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}:continue`, this.botDelay(2200, 1200), () => this.botContinueNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open window first, so a
   * timer that outlived its window no-ops instead of acting stale. */
  private botClueNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'clue' || s.turnId !== b.id) return;
    const c = botClue(s, b, this.hostLang());
    if (c && clue(s, b, c.cardId, c.text)) { this.sync(); return; }
    // Defensive: a bot must never stall the table.
    autoStep(s, Math.random, this.hostLang());
    this.sync();
  }
  private botSubmitNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'submit' || s.submissions[b.id]) return;
    const sub = botSubmit(s, b, s.clue ?? '', this.hostLang());
    if (sub && submit(s, b, sub.cardIds)) { this.sync(); return; }
    autoStep(s, Math.random, this.hostLang(), b.id);
    this.sync();
  }
  private botVoteNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'vote' || s.votes[b.id] !== undefined) return;
    const v = botVote(s, b, s.clue ?? '', this.hostLang());
    if (v && vote(s, b, v.slot)) { this.sync(); return; }
    autoStep(s, Math.random, this.hostLang(), b.id);
    this.sync();
  }
  private botContinueNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'reveal' || s.turnId !== b.id) return;
    if (continueRound(s, b)) { this.sync(); return; }
    autoStep(s, Math.random, this.hostLang());
    this.sync();
  }

  private armTurnTimer() {
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    const s = this.state;
    if (s.phase !== 'playing' || !s.turnEndsAt) return;
    const ms = Math.max(0, s.turnEndsAt - Date.now());
    this.turnTimer = setTimeout(() => {
      if (this.state.phase !== 'playing') return;
      autoStep(this.state, Math.random, this.hostLang());
      this.sync();
    }, ms);
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], score: 0, avatar };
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
        const c = msg.config as Partial<{ turnSeconds: number; targetScore: number }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 120 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        if (c.targetScore === 20 || c.targetScore === 30 || c.targetScore === 40) s.config.targetScore = c.targetScore;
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
      case 'clue':
        if (msg.cardId && typeof msg.text === 'string'
          && clue(s, player, String(msg.cardId), String(msg.text))) this.sync();
        break;
      case 'submit':
        if (Array.isArray(msg.cardIds)
          && submit(s, player, msg.cardIds.map((x: any) => String(x)))) this.sync();
        break;
      case 'vote':
        if (typeof msg.slot === 'number' && vote(s, player, msg.slot)) this.sync();
        break;
      case 'continueRound':
        if (continueRound(s, player)) this.sync();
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
          s.phase = 'lobby'; s.stage = null;
          s.deck = []; s.discard = []; s.storytellerId = null; s.clue = null;
          s.storytellerCardId = null; s.table = []; s.submissions = {}; s.votes = {};
          s.lastRound = null; s.ending = false; s.roundNo = 0; s.rounds = [];
          s.winnerIds = []; s.turnId = null; s.turnEndsAt = null;
          s.players.forEach(p => { p.hand = []; p.score = 0; });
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
    // A disconnected player never holds the table: the storyteller's
    // role passes left when they leave before clueing; any other open
    // action of theirs resolves to its default at once.
    if (s.phase === 'playing') {
      if (s.stage === 'clue' && s.storytellerId === playerId) {
        skipStoryteller(s);
      } else {
        const owes = (s.stage === 'clue' && s.turnId === playerId)
          || (s.stage === 'submit' && pendingSubmitters(s).some(x => x.id === playerId))
          || (s.stage === 'vote' && pendingVoters(s).some(x => x.id === playerId))
          || (s.stage === 'reveal' && s.turnId === playerId);
        if (owes) autoStep(s, Math.random, this.hostLang(), playerId);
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
