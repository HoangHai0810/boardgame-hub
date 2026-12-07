// Authoritative host engine — the SAME rules as
// games/just-one/logic.ts, run by the host player's browser in the
// peer/bus transports. All validation happens here; clients only send
// intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their
// ECDH-encrypted topic). The current card's words and the Mystery Word
// reach only the non-guessers' private snapshots; cancelled clues
// reach only the non-guessers, and only for the current round.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  pickNumber, submitClue, guess, pass, advanceCompare, runCompare, autoStep,
  abandonRound, allCluesIn, startError,
  MAX_PLAYERS,
} from '../../../../games/just-one/logic';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Just One';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() { this.timers.forEach(clearTimeout); this.timers = []; }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
  }
  private sync() {
    this.armTimers();
    this.broadcast();
  }
  private armTimers() {
    this.clear();
    const s = this.state;
    if (s.phase !== 'playing') return;
    if (s.turnEndsAt) {
      const ms = Math.max(0, s.turnEndsAt - Date.now());
      this.later(ms, () => {
        if (this.state.phase !== 'playing') return;
        autoStep(this.state);
        this.sync();
      });
    }
    // The compare (shatter) phase advances on its own clock.
    if (s.stage === 'compare' && s.compareEndsAt) {
      const ms = Math.max(0, s.compareEndsAt - Date.now());
      this.later(ms, () => {
        if (this.state.phase !== 'playing' || this.state.stage !== 'compare') return;
        advanceCompare(this.state);
        this.sync();
      });
    }
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    p = { id, name: cleanName(name), isHost, connected: true, avatar };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') this.armTimers();
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ turnSeconds: number; wordLang: string }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        if (c.wordLang === 'vi' || c.wordLang === 'en') s.config.wordLang = c.wordLang;
        this.broadcast();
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
      case 'pickNumber':
        if (pickNumber(s, player, Number(msg.number))) this.sync();
        break;
      case 'submitClue': {
        const slot = Number(msg.slot ?? 0);
        if (submitClue(s, player, String(msg.text ?? ''), slot)) this.sync();
        else this.hooks.sendError?.(player.id, 'CLUE_REJECTED');
        break;
      }
      case 'guess': {
        const out = guess(s, player, String(msg.text ?? ''));
        if (out !== null) this.sync();
        break;
      }
      case 'pass':
        if (pass(s, player)) this.sync();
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
          s.phase = 'lobby'; s.stage = null; s.currentCard = null; s.mysteryIndex = null;
          s.guesserId = null; s.clues = []; s.won = []; s.lostCount = 0;
          s.rounds = []; s.currentRound = null; s.turnEndsAt = null; s.compareEndsAt = null;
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
        const next = s.players.find(x => !x.isBot) ?? s.players[0];
        next.isHost = true;
      }
    } else if (p.isHost) {
      const next = s.players.find(x => x.connected && !x.isBot && x.id !== playerId)
        ?? s.players.find(x => x.connected && x.id !== playerId);
      if (next) s.players.forEach(x => { x.isHost = x.id === next.id; });
    }
    if (s.phase === 'playing') {
      // A disconnected guesser cannot finish the round: it is lost
      // like a pass and play rotates on.
      if (p.id === s.guesserId) {
        abandonRound(s);
      } else if (s.stage === 'clue' && allCluesIn(s)) {
        // The last connected writer was already in; the disconnect
        // completes the set — run the compare now.
        runCompare(s);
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
