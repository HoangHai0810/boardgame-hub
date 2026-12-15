// Authoritative host engine — the SAME rules as games/for-sale/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each
// transport must deliver them ONLY to that player (PeerJS: their data
// channel. MQTT: their ECDH-encrypted topic). Money, houses and checks
// are secret in For Sale, so they travel only through privateState.
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing For Sale from Uno or Ma Sói.
//
// Bots (games/for-sale/bots.ts) live inside the engine: the host adds
// them in the lobby, they read the state directly (public record + own
// money/houses only) and act through the same validated logic
// functions as humans.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  placeBid, passBid, pickHouse, advanceSell, autoStep, autoForDisconnected,
  addBot, removeBot, startError, MAX_PLAYERS,
} from '../../../../games/for-sale/logic';
import { botChooseAction, botsOwingAction } from '../../../../games/for-sale/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'For Sale';
/** How long the selling reveal stays on screen before the next round. */
const REVEAL_MS = 4200;

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** The turn clock, tracked apart from bot timers: re-arming the clock
   *  must not wipe bot decisions already counting down. */
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private revealTimer: ReturnType<typeof setTimeout> | null = null;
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
    if (this.revealTimer) { clearTimeout(this.revealTimer); this.revealTimer = null; }
    this.botPending.clear();
  }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
    this.driveDisconnected();
    this.driveReveal();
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
    const phaseKey = `${s.stage}:${s.roundNo}:${s.turnNo}:${s.turnId ?? ''}:${s.highBid}:${s.players.map(p => (p.picked !== null ? '1' : '0')).join('')}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    const bots = botsOwingAction(s);
    if (!bots.length) return;
    for (const b of bots) {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(800, 1300), () => this.botActNow(b));
    }
  }

  /* One bot action, run through the same validated logic a human's
   * tap goes through. Each re-validates the open window first, so a
   * timer that outlived its window no-ops instead of acting stale. */
  private botActNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing') return;
    // A stale timer from the selling window must not advance the
    // reveal: only act when this bot actually owes an action now.
    if (s.stage === 'sellReveal') return;
    if (s.stage === 'buy' && s.turnId !== b.id) return;
    if (s.stage === 'sell' && b.picked !== null) return;
    const a = botChooseAction(s, b);
    let ok = false;
    if (a?.action === 'bid') ok = placeBid(s, b, a.amount);
    else if (a?.action === 'pass') ok = passBid(s, b);
    else if (a?.action === 'pick') ok = pickHouse(s, b, a.house);
    if (ok) { this.sync(); return; }
    // Defensive: a bot must never stall the table.
    autoStep(s);
    this.sync();
  }

  /** A disconnected human never holds the table: pass their bid turn /
   *  auto-pick their selling house as soon as it is owed. */
  private driveDisconnected() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    for (const p of s.players) {
      if (!p.connected && !p.isBot) {
        const key = `disc:${s.stage}:${s.roundNo}:${s.turnNo}:${p.id}`;
        this.scheduleBot(key, 350, () => {
          if (autoForDisconnected(this.state, p)) this.sync();
        });
      }
    }
  }

  /** The selling reveal pauses, then the next round is dealt. */
  private driveReveal() {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'sellReveal') return;
    if (this.revealTimer) return;
    this.revealTimer = setTimeout(() => {
      this.revealTimer = null;
      if (advanceSell(this.state)) this.sync();
    }, REVEAL_MS);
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
    p = {
      id, name: cleanName(name), isHost, connected: true, avatar,
      money: 0, houses: [], checks: [], bid: 0, passed: false, picked: null,
    };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  turn deadline lives in the state itself, so the successor engine
   *  simply re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === 'playing') {
      this.armTurnTimer();
      this.driveBots();
      this.driveDisconnected();
      this.driveReveal();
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
      case 'bid':
        if (typeof msg.amount === 'number' && placeBid(s, player, msg.amount)) this.sync();
        break;
      case 'passBid':
        if (passBid(s, player)) this.sync();
        break;
      case 'pickHouse':
        if (typeof msg.house === 'number' && pickHouse(s, player, msg.house)) this.sync();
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
          s.phase = 'lobby';
          s.stage = 'buy';
          s.houseDeck = []; s.checkDeck = []; s.tableHouses = []; s.tableChecks = [];
          s.roundNo = 0; s.starterId = null; s.turnId = null; s.turnNo = 0;
          s.highBid = 0; s.highBidderId = null; s.roundBuys = []; s.lastReveal = [];
          s.winnerIds = []; s.lastAction = null; s.rounds = []; s.turnEndsAt = null;
          s.players.forEach(p => {
            p.money = 0; p.houses = []; p.checks = []; p.bid = 0; p.passed = false; p.picked = null;
          });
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
    // A disconnected player never holds the table: pass their bid turn
    // / auto-pick their selling house at once.
    autoForDisconnected(s, p);
    this.sync();
  }
  canAcceptJoin(playerId: string): 'ok' | 'started' | 'full' {
    if (this.state.players.some(p => p.id === playerId)) return 'ok';
    if (this.state.phase !== 'lobby') return 'started';
    if (this.state.players.length >= MAX_PLAYERS) return 'full';
    return 'ok';
  }
}
