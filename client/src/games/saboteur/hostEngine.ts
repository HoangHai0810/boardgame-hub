// Authoritative host engine — the SAME rules as games/saboteur/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each transport
// must deliver them ONLY to that player (PeerJS: their data channel.
// MQTT: their ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Saboteur from Sushi Go, Coup or Ma Sói.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  playPath, playAction, discardCard, autoDiscard, pickGold, autoPickGold,
  goldPickCurrent, advanceAfterRoundEnd, addBot, removeBot, MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/saboteur/logic';
import type { Config, Tool } from '../../../../games/saboteur/logic';
import {
  BotMemory, createBotMemory, updateBotMemory, botTurn, botPickGold,
} from '../../../../games/saboteur/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  /** Out-of-band error signal to one player (e.g. 'KICKED'). Optional. */
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Dwarf';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** The turn/pick clock, tracked apart from bot timers: re-arming the
   *  clock must not wipe a bot decision already counting down. */
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bot actions already scheduled (one key per decision). driveBots()
   *  re-runs after every broadcast, so without this a bot would collect
   *  a new timer on every state change. */
  private botPending = new Set<string>();
  private botPhaseKey = '';
  /** Host-side move counter: increments on every state-changing sync,
   *  so bot schedule keys (`turn:{round}:{moveSeq}:{botId}`) name one
   *  exact decision and never depend on the turn clock — the "Tự do"
   *  (no-clock) mode drives bots the same way. */
  private moveSeq = 0;
  /** Public-record behaviour ledger shared by the bots (each bot
   *  combines it with its own hand/role/peeks; it holds no secrets). */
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
    // Bots live inside the engine — they read the state directly and
    // have no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  private sync() { this.moveSeq++; this.armTimers(); this.broadcast(); }

  /** Schedule one bot decision (guarded by botPending). The delay is
   *  human-like on purpose: an instant bot betrays that it is a bot. */
  private scheduleBot(key: string, ms: number, fn: () => void) {
    if (this.botPending.has(key)) return;
    this.botPending.add(key);
    this.later(ms, () => { this.botPending.delete(key); fn(); });
  }
  private botDelay() { return 1200 + Math.random() * 1400; }

  /** Make sure the bot that owes an action has one scheduled. Called
   *  after every broadcast; stale timers re-validate and no-op. Bots
   *  never act at roundEnd/results — the (human) host presses
   *  next-round. */
  private driveBots() {
    const s = this.state;
    const phaseKey = s.phase === 'playing'
      ? `turn:${s.round}:${this.moveSeq}:${s.turn ?? ''}`
      : s.phase === 'goldPick'
        ? `pick:${s.round}:${s.goldPick?.idx ?? -1}:${goldPickCurrent(s)?.id ?? ''}`
        : '';
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    if (!phaseKey) return;
    if (s.phase === 'playing') {
      const b = s.players.find(p => p.isBot && p.connected && p.id === s.turn);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(), () => this.botTurnNow(b));
    } else if (s.phase === 'goldPick') {
      const b = s.players.find(p => p.isBot && p.connected && p.id === goldPickCurrent(s)?.id);
      if (b) this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(), () => this.botPickNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open decision first, so a
   * timer that outlived its turn no-ops instead of acting stale. */
  private botTurnNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.turn !== b.id) return;
    const move = botTurn(s, b, this.botMemory);
    let ok = false;
    if (move.type === 'path') ok = playPath(s, b, move.cardId, move.x, move.y, move.rotated);
    else if (move.type === 'action') ok = playAction(s, b, move.cardId, move.target);
    else ok = discardCard(s, b, move.cardId);
    if (ok) { this.sync(); return; }
    // Defensive: botTurn only returns legal moves (locked by tests),
    // but a bot must never stall the table — fall back to the timeout
    // default (a pass-discard).
    autoDiscard(s);
    this.sync();
  }
  private botPickNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'goldPick' || goldPickCurrent(s)?.id !== b.id) return;
    if (pickGold(s, b, botPickGold(s, b))) { this.sync(); return; }
    autoPickGold(s);
    this.sync();
  }
  /** The turn clock re-arms from turnEndsAt after every broadcast; on
   *  expiry the current player auto-discards a random card (a pass —
   *  never an automatic path play). The gold-pick clock re-arms from
   *  pickEndsAt the same way (random remaining card). turnSeconds 0
   *  ("Tự do") means no clock: both deadlines stay null and this arm
   *  is a no-op — one AFK player can then hold the table, by the host's
   *  explicit choice. */
  private armTimers() {
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    const s = this.state;
    if (s.phase === 'playing' && s.turnEndsAt) {
      const ms = Math.max(0, s.turnEndsAt - Date.now());
      this.turnTimer = setTimeout(() => {
        if (this.state.phase !== 'playing') return;
        autoDiscard(this.state);
        this.sync();
      }, ms);
    } else if (s.phase === 'goldPick' && s.pickEndsAt) {
      const ms = Math.max(0, s.pickEndsAt - Date.now());
      this.turnTimer = setTimeout(() => {
        if (this.state.phase !== 'goldPick') return;
        autoPickGold(this.state);
        this.sync();
      }, ms);
    }
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    if (this.state.phase !== 'lobby') {
      // Closed-tab rejoin (H1): the tab's client id lives in
      // sessionStorage, so a fresh tab gets a NEW id and can never match
      // the seat by id. Adopt the single disconnected seat with this
      // exact name instead — hand, role and gold survive. A name that
      // matches no vacant seat is NOT a player: say so (GAME_STARTED)
      // instead of silently adding a card-less seat mid-game.
      const seats = this.state.players.filter(x => !x.connected && x.name === cleanName(name));
      if (seats.length === 1) {
        p = seats[0];
        p.id = id;
        p.connected = true;
        if (avatar) p.avatar = avatar;
        return p;
      }
      this.hooks.sendError?.(id, 'GAME_STARTED');
      return { id, name: cleanName(name), isHost: false, connected: false, role: null, hand: [], broken: [], gold: [], wins: 0, avatar };
    }
    p = { id, name: cleanName(name), isHost, connected: true, role: null, hand: [], broken: [], gold: [], wins: 0, avatar };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  deadline lives in the state itself, so the successor engine simply
   *  re-schedules whatever the dead host had pending. The behaviour
   *  ledger rebuilds from the state feed (128 entries — a full round)
   *  and driveBots() re-schedules a bot whose turn or gold pick was
   *  pending when the old host dropped. */
  resumeTimers() {
    updateBotMemory(this.botMemory, this.state);
    if (this.state.phase === 'playing' || this.state.phase === 'goldPick') {
      this.armTimers();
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
        const c = msg.config as Partial<Config> | undefined;
        if (!c) return;
        if (typeof c.turnSeconds === 'number' && [45, 60, 90, 0].includes(c.turnSeconds)) s.config.turnSeconds = c.turnSeconds as 45 | 60 | 90 | 0;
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
      case 'nextRound': {
        if (!player.isHost) return;
        // After round 3 this finishes the game (nugget totals + winners)
        // from the round-3 breakdown instead of dealing a round 4.
        if (advanceAfterRoundEnd(s)) this.sync();
        break;
      }
      case 'playPath': {
        if (typeof msg.cardId !== 'string' || typeof msg.x !== 'number' || typeof msg.y !== 'number') return;
        if (playPath(s, player, msg.cardId, msg.x, msg.y, !!msg.rotated)) this.sync();
        break;
      }
      case 'playAction': {
        if (typeof msg.cardId !== 'string' || !msg.target) return;
        const target = {
          playerId: typeof msg.target.playerId === 'string' ? msg.target.playerId : undefined,
          tool: typeof msg.target.tool === 'string' ? msg.target.tool as Tool : undefined,
          goalKey: typeof msg.target.goalKey === 'string' ? msg.target.goalKey : undefined,
          x: typeof msg.target.x === 'number' ? msg.target.x : undefined,
          y: typeof msg.target.y === 'number' ? msg.target.y : undefined,
        };
        if (playAction(s, player, msg.cardId, target)) this.sync();
        break;
      }
      case 'discardCard': {
        if (typeof msg.cardId !== 'string') return;
        if (discardCard(s, player, msg.cardId)) this.sync();
        break;
      }
      case 'pickGold': {
        if (typeof msg.cardId !== 'string') return;
        if (pickGold(s, player, msg.cardId)) this.sync();
        break;
      }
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
          s.round = 1; s.phase = 'lobby'; s.turn = null; s.turnEndsAt = null;
          s.goldPick = null; s.pickEndsAt = null; s.lastRound = null; s.winners = null;
          s.board = {}; s.deck = []; s.discard = []; s.goldDeck = [];
          s.players.forEach(p => { p.hand = []; p.broken = []; p.gold = []; p.role = null; });
          this.broadcast();
        }
        break;
    }
  }
  disconnect(playerId: string) {
    const s = this.state; const p = s.players.find(x => x.id === playerId); if (!p) return;
    p.connected = false;
    if (s.phase === 'lobby' || s.phase === 'results') {
      s.players = s.players.filter(x => x.id !== playerId);
      if (s.players.length && !s.players.some(x => x.isHost)) {
        // Host flag goes to a connected HUMAN first — a bot host could
        // never press start/next-round for the table.
        const next = s.players.find(x => x.connected && !x.isBot) ?? s.players.find(x => x.connected) ?? s.players[0];
        next.isHost = true;
      }
    } else if (p.isHost) {
      // Host migrates to a connected human when one is left (bots are
      // always "connected", so an unfiltered pick could crown a bot
      // seated before the guest).
      const next = s.players.find(x => x.connected && !x.isBot && x.id !== playerId)
        ?? s.players.find(x => x.connected && x.id !== playerId);
      if (next) s.players.forEach(x => { x.isHost = x.id === next.id; });
    }
    // A disconnected player never holds the table: if it was their turn,
    // auto-discard for them at once; if they were picking gold, pick a
    // random remaining card for them.
    if (s.phase === 'playing' && s.turn === playerId) autoDiscard(s);
    if (s.phase === 'goldPick' && goldPickCurrent(s)?.id === playerId) autoPickGold(s);
    this.sync();
  }
  canAcceptJoin(playerId: string): 'ok' | 'started' | 'full' {
    if (this.state.players.some(p => p.id === playerId)) return 'ok';
    if (this.state.phase === 'lobby') {
      if (this.state.players.length >= MAX_PLAYERS) return 'full';
      return 'ok';
    }
    // Mid-game (H1): a closed tab returns with a NEW client id, so the
    // id check above can never match a returning player. Open the gate
    // ONLY while a seat is actually vacant-disconnected — addPlayer then
    // adopts that seat by exact name, and a stranger whose name matches
    // no vacant seat still gets GAME_STARTED there. With nobody
    // disconnected, a fresh joiner is rejected exactly as before.
    if (this.state.phase === 'playing' || this.state.phase === 'goldPick' || this.state.phase === 'roundEnd') {
      return this.state.players.some(p => !p.connected) ? 'ok' : 'started';
    }
    return 'started';
  }
}
