// Authoritative host engine — the SAME rules as
// games/wavelength/logic.ts, run by the host player's browser in the
// peer/bus transports. All validation happens here; clients only send
// intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their
// ECDH-encrypted topic). The hidden target reaches exactly one
// private snapshot: the Psychic's.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  giveClue, setDial, readyDial, voteSide, skipReveal, autoStep, markReady,
  switchTeam, shuffleTeams, startError, smallerTeam, addBot, removeBot,
  psychicSilenced,
  MAX_PLAYERS,
} from '../../../../games/wavelength/logic';
import { botClueBankIdx, botDialTarget, botSide } from '../../../../games/wavelength/bots';
import type { Side } from '../../../../games/wavelength/logic';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Wavelength';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  private botPending = new Set<string>();
  private botPhaseKey = '';
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() { this.timers.forEach(clearTimeout); this.timers = []; this.botPending.clear(); }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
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
    const phaseKey = `${s.phase}:${s.stage ?? ''}:${s.rounds.length}:${s.round}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    if (s.phase !== 'playing') return;
    const bots = s.players.filter(p => p.isBot && p.connected);
    if (!bots.length) return;
    const roundKey = `${s.round}:${s.rounds.length}`;
    if (s.stage === 'clue') {
      const b = bots.find(p => p.id === s.psychicId);
      if (b) this.scheduleBot(`clue:${roundKey}:${b.id}`, this.botDelay(1800, 1800), () => this.botClue(b));
    } else if (s.stage === 'guess') {
      const guessers = bots.filter(p => p.id !== s.psychicId && (s.mode === 'coop' || p.team === s.activeTeam));
      guessers.forEach((b, i) => {
        if (s.readyIds.includes(b.id)) return;
        // Stagger: each bot turns the dial to its own reading, then
        // readies up a beat later — the last reading stands unless a
        // human drags after it.
        this.scheduleBot(`dial:${roundKey}:${b.id}`, this.botDelay(1200, 900) + i * 1100, () => this.botDial(b));
        this.scheduleBot(`ready:${roundKey}:${b.id}`, this.botDelay(2600, 1200) + i * 1100, () => this.botReady(b));
      });
    } else if (s.stage === 'leftright') {
      for (const b of bots) {
        if (b.team === s.activeTeam || s.lrVotes[b.id]) continue;
        this.scheduleBot(`side:${roundKey}:${b.id}`, this.botDelay(1200, 2000), () => this.botVoteSide(b));
      }
    }
  }

  private botClue(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'clue' || s.psychicId !== b.id) return;
    if (giveClue(s, b, '', botClueBankIdx(s))) this.sync();
  }
  private botDial(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'guess' || s.readyIds.includes(b.id)) return;
    if (setDial(s, b, botDialTarget(s, b))) this.broadcast();
  }
  private botReady(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'guess') return;
    if (readyDial(s, b)) this.sync();
  }
  private botVoteSide(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'leftright' || s.lrVotes[b.id]) return;
    if (voteSide(s, b, botSide(s, b))) this.sync();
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
    p = { id, name: cleanName(name), isHost, connected: true, team: smallerTeam(this.state), avatar };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') { this.armTurnTimer(); this.driveBots(); }
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ turnSeconds: number; mode: string }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        if (c.mode === 'teams' || c.mode === 'coop') s.config.mode = c.mode;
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
      case 'switchTeam':
        if (switchTeam(s, player)) this.broadcast();
        break;
      case 'shuffleTeams':
        if (player.isHost && shuffleTeams(s)) this.broadcast();
        break;
      case 'giveClue':
        if (giveClue(s, player, String(msg.text ?? ''), typeof msg.bankIdx === 'number' ? msg.bankIdx : null)) this.sync();
        break;
      case 'setDial':
        // Dial drags stream in; broadcast without re-arming the clock.
        if (setDial(s, player, Number(msg.pos))) this.broadcast();
        break;
      case 'readyDial':
        if (readyDial(s, player)) this.sync();
        break;
      case 'voteSide':
        if ((msg.side === 'left' || msg.side === 'right') && voteSide(s, player, msg.side as Side)) this.sync();
        break;
      case 'skipReveal':
        if (skipReveal(s, player)) this.sync();
        break;
      case 'chat': {
        // Rulebook silence: the Psychic cannot communicate (chat or
        // reactions) from seeing the target until the reveal.
        if (psychicSilenced(s, player.id)) break;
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
          s.phase = 'lobby'; s.stage = null; s.scores = [0, 0]; s.psychicId = null;
          s.clueText = ''; s.clueBankIdx = null; s.readyIds = []; s.lrVotes = {};
          s.rounds = []; s.winner = null; s.feed = []; s.turnEndsAt = null; s.suddenDeath = false;
          s.sdGains = [0, 0]; s.sdTurns = [false, false];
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
      // A disconnected Psychic never holds the table: the bank clue
      // nearest the target goes out at once.
      if (s.stage === 'clue' && s.psychicId === playerId) autoStep(s);
      else markReady(s, playerId);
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
