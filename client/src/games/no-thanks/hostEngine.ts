// Authoritative host engine — the SAME rules as games/no-thanks/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each
// transport must deliver them ONLY to that player (PeerJS: their data
// channel. MQTT: their ECDH-encrypted topic). Chip counts in hand are
// secret in No Thanks!, so they travel only through privateState
// (own chips) or not at all (everyone else's).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing No Thanks! from Uno or Ma Sói.
//
// Bots (games/no-thanks/bots.ts) live inside the engine: the host adds
// them in the lobby and they act through the same validated
// passCard()/takeCard() as humans, deciding only from information a
// human in their seat could see.
import {
  GameState, Player, createGame, startGame, nextRound, publicState, privateState,
  passCard, takeCard, autoStep, autoForDisconnected,
  addBot, removeBot, startError, MAX_PLAYERS,
} from '../../../../games/no-thanks/logic';
import { botChoose, botsOwingAction } from '../../../../games/no-thanks/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'No Thanks';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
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
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
    this.driveDisconnected();
  }
  private sync() {
    this.armTurnTimer();
    this.broadcast();
  }
  private scheduleBot(key: string, ms: number, fn: () => void) {
    if (this.botPending.has(key)) return;
    this.botPending.add(key);
    this.later(ms, () => { this.botPending.delete(key); fn(); });
  }
  private botDelay(min: number, spread: number) { return min + Math.random() * spread; }

  private driveBots() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    const phaseKey = `${s.round}:${s.seq}:${s.turnId ?? ''}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    for (const b of botsOwingAction(s)) {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(700, 900), () => this.botActNow(b));
    }
  }

  private botActNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.turnId !== b.id) return;
    const act = botChoose(s, b);
    const ok = act === 'pass' ? passCard(s, b) : takeCard(s, b);
    if (!ok) autoStep(s); // defensive: a bot must never stall the table
    this.sync();
  }

  private driveDisconnected() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    for (const p of s.players) {
      if (!p.connected && !p.isBot) {
        const key = `disc:${s.round}:${s.seq}:${p.id}`;
        this.scheduleBot(key, 400, () => {
          if (autoForDisconnected(this.state, p)) this.sync();
        });
      }
    }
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
      chips: 0, cards: [], total: 0, roundScores: [],
    };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') {
      this.armTurnTimer();
      this.driveBots();
      this.driveDisconnected();
    }
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ mode: string; rounds: number; turnSeconds: number }> | undefined;
        if (!c) return;
        if (c.mode === 'classic' || c.mode === 'amigo') s.config.mode = c.mode;
        if (c.rounds === 1 || c.rounds === 2 || c.rounds === 4) s.config.rounds = c.rounds;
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
      case 'pass': {
        if (passCard(s, player)) this.sync();
        break;
      }
      case 'take': {
        if (takeCard(s, player)) this.sync();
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
          s.deck = []; s.active = null; s.pile = 0;
          s.turnId = null; s.round = 1; s.seq = 0;
          s.winnerIds = []; s.lastAction = null; s.takeLog = []; s.turnEndsAt = null;
          s.players.forEach(p => { p.chips = 0; p.cards = []; p.total = 0; p.roundScores = []; });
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
