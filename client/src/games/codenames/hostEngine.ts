// Authoritative host engine — the SAME rules as
// games/codenames/logic.ts, run by the host player's browser in the
// peer/bus transports. All validation happens here; clients only send
// intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their
// ECDH-encrypted topic). The secret key reaches exactly two private
// snapshots: the two Spymasters'.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  giveClue, guess, endGuessing, togglePin, autoStep,
  switchTeam, shuffleTeams, setSpymaster, startError,
  spymasterSilenced,
  MAX_PLAYERS,
} from '../../../../games/codenames/logic';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Codenames';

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
    this.armTurnTimer();
    this.broadcast();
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
    // Join the smaller team; first seat of a team is its Spymaster.
    const red = this.state.players.filter(x => x.team === 0).length;
    const blue = this.state.players.filter(x => x.team === 1).length;
    const team = red <= blue ? 0 : 1;
    const isSpy = !this.state.players.some(x => x.team === team && x.isSpymaster);
    p = { id, name: cleanName(name), isHost, connected: true, team, isSpymaster: isSpy, avatar };
    this.state.players.push(p); return p;
  }
  resumeTimers() {
    if (this.state.phase === 'playing') this.armTurnTimer();
  }
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{ turnSeconds: number; wordLang: string; rotateSpymaster: boolean }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        if (c.wordLang === 'vi' || c.wordLang === 'en') s.config.wordLang = c.wordLang;
        if (typeof c.rotateSpymaster === 'boolean') s.config.rotateSpymaster = c.rotateSpymaster;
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
      case 'switchTeam':
        if (switchTeam(s, player)) this.broadcast();
        break;
      case 'shuffleTeams':
        if (player.isHost && shuffleTeams(s)) this.broadcast();
        break;
      case 'setSpymaster':
        if (setSpymaster(s, player)) this.broadcast();
        break;
      case 'giveClue': {
        const num = msg.number === null ? null : Number(msg.number);
        if (giveClue(s, player, String(msg.word ?? ''), num)) this.sync();
        else this.hooks.sendError?.(player.id, 'CLUE_REJECTED');
        break;
      }
      case 'guess':
        if (guess(s, player, Number(msg.idx)) !== null) this.sync();
        break;
      case 'endGuessing':
        if (endGuessing(s, player)) this.sync();
        break;
      case 'togglePin':
        if (togglePin(s, player, Number(msg.idx))) this.broadcast();
        break;
      case 'chat': {
        // Rulebook silence: the Spymaster cannot communicate (chat or
        // reactions) from giving the clue until the turn ends.
        if (spymasterSilenced(s, player.id)) break;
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
          s.phase = 'lobby'; s.stage = null; s.clue = null; s.guessesMade = 0;
          s.guessesLeft = null; s.pins = [[], []]; s.winner = null; s.assassinHit = false;
          s.rounds = []; s.currentRound = null; s.feed = []; s.turnEndsAt = null;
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
      // A team that lost its Spymaster promotes its longest-seated member.
      for (const team of [0, 1] as const) {
        const members = s.players.filter(x => x.team === team);
        if (members.length && !members.some(x => x.isSpymaster)) members[0].isSpymaster = true;
      }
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
      // A disconnected Spymaster hands the key to the longest-seated
      // connected Operative of the team, so the table never waits on a
      // ghost — the new Spymaster receives the key in the next broadcast.
      if (p.isSpymaster) {
        const next = s.players.find(x => x.team === p.team && x.connected && !x.isSpymaster);
        if (next) { p.isSpymaster = false; next.isSpymaster = true; }
        else if (s.stage === 'clue' && s.activeTeam === p.team) autoStep(s);
      }
      if (s.stage === 'guess' && s.activeTeam === p.team) {
        const anyGuesser = s.players.some(x => x.team === s.activeTeam && !x.isSpymaster && x.connected);
        if (!anyGuesser) autoStep(s);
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
