// Authoritative host engine — the SAME rules as games/flip-7/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Flip 7 has no
// secret hand (every line is face up), but private snapshots still
// travel only through sendPriv(playerId, ...) like every other game.
//
// Automated flips (the initial deal, a Flip Three sequence) are paced
// here at ~600 ms per card so the whole table watches each flip land;
// bots (games/flip-7/bots.ts) decide through the same validated
// hit()/stay()/chooseTarget() as humans, from public information only.
import {
  GameState, Player, createGame, startGame, nextRound, publicState, privateState,
  advance, needsStep, hit, stay, chooseTarget, autoStep, autoForDisconnected,
  addBot, removeBot, startError, MAX_PLAYERS,
} from '../../../../games/flip-7/logic';
import { botChoose, botsOwingAction } from '../../../../games/flip-7/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Flip 7';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingKeys = new Set<string>();
  private stateKey = '';
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    this.pendingKeys.clear();
  }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.drive();
  }
  private sync() {
    this.armTurnTimer();
    this.broadcast();
  }
  private schedule(key: string, ms: number, fn: () => void) {
    if (this.pendingKeys.has(key)) return;
    this.pendingKeys.add(key);
    this.later(ms, () => { this.pendingKeys.delete(key); fn(); });
  }

  /** Pace automated flips, bot decisions and disconnected defaults. */
  private drive() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    const key = `${s.round}:${s.seq}:${s.turnId ?? ''}:${s.pending?.action ?? ''}`;
    if (key !== this.stateKey) { this.stateKey = key; this.pendingKeys.clear(); }
    if (needsStep(s)) {
      // ~600 ms per flip: the table watches the deal / Flip Three land.
      this.schedule(`step:${key}`, 600, () => {
        if (advance(this.state)) this.sync();
      });
      return;
    }
    for (const b of botsOwingAction(s)) {
      this.schedule(`bot:${key}:${b.id}`, 700 + Math.random() * 800, () => this.botActNow(b));
    }
    for (const p of s.players) {
      if (!p.connected && !p.isBot && s.turnId === p.id) {
        this.schedule(`disc:${key}:${p.id}`, 400, () => {
          if (autoForDisconnected(this.state, p)) this.sync();
        });
      }
    }
  }

  private botActNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.turnId !== b.id) return;
    const act = botChoose(s, b);
    const ok = act.kind === 'target' ? chooseTarget(s, b, act.targetId)
      : act.kind === 'stay' ? stay(s, b)
      : hit(s, b);
    if (!ok) autoStep(s); // defensive: a bot must never stall the table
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
    p = {
      id, name: cleanName(name), isHost, connected: true, avatar,
      numbers: [], modifiers: [], secondChance: false, status: 'active',
      deadCards: [], total: 0, roundScores: [], lastRoundScore: 0,
    };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') {
      this.armTurnTimer();
      this.drive();
    }
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ target: number; turnSeconds: number }> | undefined;
        if (!c) return;
        if (c.target === 100 || c.target === 200 || c.target === 300) s.config.target = c.target;
        if (c.turnSeconds === 15 || c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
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
      case 'nextRound': {
        if (!player.isHost || s.phase !== 'roundEnd') return;
        if (nextRound(s)) this.sync();
        break;
      }
      case 'hit': {
        if (hit(s, player)) this.sync();
        break;
      }
      case 'stay': {
        if (stay(s, player)) this.sync();
        break;
      }
      case 'chooseTarget': {
        if (msg.targetId && chooseTarget(s, player, String(msg.targetId))) this.sync();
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
        if (player.isHost && (s.phase === 'results' || s.phase === 'roundEnd')) {
          s.phase = 'lobby';
          s.deck = []; s.discard = []; s.dealQueue = [];
          s.pending = null; s.forced = null; s.deferred = null; s.resume = null;
          s.turnId = null; s.round = 1; s.seq = 0; s.flip7By = null;
          s.winnerIds = []; s.events = []; s.turnEndsAt = null;
          s.players.forEach(p => {
            p.numbers = []; p.modifiers = []; p.secondChance = false;
            p.status = 'active'; p.deadCards = [];
            p.total = 0; p.roundScores = []; p.lastRoundScore = 0;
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
        const next = s.players.find(x => !x.isBot) ?? s.players[0];
        next.isHost = true;
      }
    } else if (p.isHost) {
      const next = s.players.find(x => x.connected && !x.isBot && x.id !== playerId)
        ?? s.players.find(x => x.connected && x.id !== playerId);
      if (next) s.players.forEach(x => { x.isHost = x.id === next.id; });
    }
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
