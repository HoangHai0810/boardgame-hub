// Authoritative host engine — the SAME rules as games/trio/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each
// transport must deliver them ONLY to that player (PeerJS: their data
// channel. MQTT: their ECDH-encrypted topic). Hands and face-down
// middle cards are secret in Trio, so they travel only through
// privateState (own hand) or not at all (middle values).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Trio from Uno or Ma Sói.
//
// Bots (games/trio/bots.ts) live inside the engine: the host adds them
// in the lobby, each keeps a memory fed ONLY from the public state
// (observe()), and they act through the same validated reveal() as
// humans.
import {
  GameState, Player, RevealSource, createGame, startGame, publicState, privateState,
  reveal, advancePause, autoStep, autoForDisconnected,
  addBot, removeBot, startError, MAX_PLAYERS,
} from '../../../../games/trio/logic';
import { BotMemory, createBotMemory, observe, botChooseReveal, botsOwingAction } from '../../../../games/trio/bots';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Trio';
/** How long a mismatch/trio stays on screen before cards return or
 *  are collected and the turn passes. */
const PAUSE_MS = 1700;

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private botPending = new Set<string>();
  private botPhaseKey = '';
  /** One public-information memory per bot seat. */
  private botMemories = new Map<string, BotMemory>();
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() {
    this.timers.forEach(clearTimeout); this.timers = [];
    if (this.turnTimer) { clearTimeout(this.turnTimer); this.turnTimer = null; }
    if (this.pauseTimer) { clearTimeout(this.pauseTimer); this.pauseTimer = null; }
    this.botPending.clear();
  }
  broadcast() {
    const pub = publicState(this.state);
    // Bots watch the same public table as everyone else.
    for (const p of this.state.players) {
      if (!p.isBot) continue;
      let mem = this.botMemories.get(p.id);
      if (!mem) { mem = createBotMemory(); this.botMemories.set(p.id, mem); }
      observe(mem, pub);
    }
    this.hooks.sendPub(pub);
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
    this.driveDisconnected();
    this.drivePause();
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
    const phaseKey = `${s.stage}:${s.turnNo}:${s.revealSeq}:${s.turnId ?? ''}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    for (const b of botsOwingAction(s)) {
      this.scheduleBot(`${phaseKey}:${b.id}`, this.botDelay(750, 1100), () => this.botActNow(b));
    }
  }

  private botActNow(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'reveal' || s.turnId !== b.id) return;
    let mem = this.botMemories.get(b.id);
    if (!mem) { mem = createBotMemory(); this.botMemories.set(b.id, mem); }
    const src = botChooseReveal(s, b, mem);
    if (src && reveal(s, b, src)) { this.sync(); return; }
    // Defensive: a bot must never stall the table.
    autoStep(s);
    this.sync();
  }

  private driveDisconnected() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    for (const p of s.players) {
      if (!p.connected && !p.isBot) {
        const key = `disc:${s.turnNo}:${s.revealSeq}:${p.id}`;
        this.scheduleBot(key, 400, () => {
          if (autoForDisconnected(this.state, p)) this.sync();
        });
      }
    }
  }

  private drivePause() {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'pause') return;
    if (this.pauseTimer) return;
    this.pauseTimer = setTimeout(() => {
      this.pauseTimer = null;
      if (advancePause(this.state)) this.sync();
    }, PAUSE_MS);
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
      hand: [], trios: [],
    };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') {
      this.armTurnTimer();
      this.driveBots();
      this.driveDisconnected();
      this.drivePause();
    }
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ mode: string; turnSeconds: number }> | undefined;
        if (!c) return;
        if (c.mode === 'simple' || c.mode === 'spicy') s.config.mode = c.mode;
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
        if (removeBot(s, String(msg.targetId))) { this.botMemories.delete(String(msg.targetId)); this.broadcast(); }
        break;
      }
      case 'startGame': {
        if (!player.isHost) return;
        if (s.phase !== 'lobby' && s.phase !== 'results') return;
        if (startError(s)) return;
        this.clear();
        this.botMemories.clear();
        startGame(s);
        this.sync();
        break;
      }
      case 'reveal': {
        const src = msg.source as RevealSource | undefined;
        if (!src || typeof src !== 'object') return;
        const valid = (src.kind === 'hand' && typeof src.playerId === 'string' && (src.end === 'low' || src.end === 'high'))
          || (src.kind === 'middle' && Number.isInteger(src.index));
        if (valid && reveal(s, player, src)) this.sync();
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
          s.phase = 'lobby';
          s.stage = 'reveal';
          s.middle = []; s.revealed = []; s.pauseKind = null;
          s.turnId = null; s.turnNo = 0; s.revealSeq = 0;
          s.winnerIds = []; s.lastAction = null; s.trioLog = []; s.turnEndsAt = null;
          s.players.forEach(p => { p.hand = []; p.trios = []; });
          this.botMemories.clear();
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
