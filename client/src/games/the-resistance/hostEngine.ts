// Authoritative host engine — the SAME rules as
// games/the-resistance/logic.ts, run by the host player's browser in
// the peer/bus transports. All validation happens here; clients only
// send intents. Private snapshots leave the engine only through
// sendPriv(playerId, ...) — each transport must deliver them ONLY to
// that player (PeerJS: their data channel. MQTT: their
// ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing The Resistance from Uno or Ma Sói.
import {
  GameState, Player, createGame, startGame, publicState, privateState,
  proposeTeam, vote, playMission, autoStep, markVoted, markPlayed,
  addBot, removeBot, markAssassination, assassinate, assassinOf,
  setAvalonOption, normalizeAvalon, defaultAvalon,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/the-resistance/logic';
import { botProposeTeam, botVote, botMissionCard, botAssassinationMark, botAssassinate } from '../../../../games/the-resistance/bots';
import type { VoteChoice, MissionCard } from '../../../../games/the-resistance/logic';

export type Pub = ReturnType<typeof publicState> & {
  /** Session game counter for the results "Ván N" label (2026-12-02
   *  redesign). Additive host-side field — logic.ts untouched; the
   *  counter rides on the state object so host migration keeps it. */
  sessionGame: number;
};
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  /** Out-of-band error signal to one player (e.g. 'KICKED'). Optional. */
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Resistance';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** Bot actions already scheduled (one key per decision). driveBots()
   *  re-runs after every broadcast, so without this a bot would collect
   *  a new timer on every state change. Keys are scoped to the mission /
   *  stage / round, so a fresh decision always gets a fresh key. */
  private botPending = new Set<string>();
  private botPhaseKey = '';
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() { this.timers.forEach(clearTimeout); this.timers = []; this.botPending.clear(); }
  broadcast() {
    const pub: Pub = { ...publicState(this.state), sessionGame: (this.state as { sessionGame?: number }).sessionGame ?? 1 };
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Broadcast + re-arm the phase timer (the only timer this game has).
   *  The phase timer arms first: arming clears pending timers, and the
   *  broadcast's driveBots() then re-schedules every bot action owed. */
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
   *  after every broadcast, so a bot whose timer was wiped by a phase
   *  transition is simply re-scheduled. */
  private driveBots() {
    const s = this.state;
    const phaseKey = `${s.phase}:${s.stage ?? ''}:${s.missionIndex}:${s.rejectCount}:${s.round}`;
    if (phaseKey !== this.botPhaseKey) { this.botPhaseKey = phaseKey; this.botPending.clear(); }
    if (s.phase !== 'playing') return;
    const bots = s.players.filter(p => p.isBot && p.connected);
    if (!bots.length) return;
    if (s.stage === 'propose') {
      const b = bots.find(p => p.id === s.leaderId);
      if (b) this.scheduleBot(`propose:${s.round}:${s.missionIndex}:${s.rejectCount}:${b.id}`, this.botDelay(1600, 1600), () => this.botPropose(b));
    } else if (s.stage === 'vote') {
      for (const b of bots) {
        if (s.votes[b.id]) continue;
        this.scheduleBot(`vote:${s.round}:${s.missionIndex}:${s.rejectCount}:${b.id}`, this.botDelay(1200, 2200), () => this.botCastVote(b));
      }
    } else if (s.stage === 'mission') {
      for (const b of bots) {
        if (!(s.proposedTeam ?? []).includes(b.id) || s.missionPlays[b.id]) continue;
        this.scheduleBot(`mission:${s.round}:${s.missionIndex}:${b.id}`, this.botDelay(1500, 1800), () => this.botPlayCard(b));
      }
    } else if (s.stage === 'assassination') {
      // Evil bots mark their Merlin candidate first; the Assassin bot
      // shoots after the marks land (and after humans had a moment).
      for (const b of bots) {
        if (b.role !== 'spy') continue;
        if (b.character === 'assassin') {
          this.scheduleBot(`assassinate:${s.round}:${b.id}`, this.botDelay(5000, 2500), () => this.botShoot(b));
        } else if (!s.assassination.marks[b.id]) {
          this.scheduleBot(`mark:${s.round}:${b.id}`, this.botDelay(1800, 2200), () => this.botMark(b));
        }
      }
    }
  }

  /** One bot action, run through the same validated logic a human's
   *  tap goes through. */
  private botPropose(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'propose' || s.leaderId !== b.id) return;
    if (proposeTeam(s, b, botProposeTeam(s, b))) this.sync();
  }
  private botCastVote(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'vote' || s.votes[b.id]) return;
    if (vote(s, b, botVote(s, b))) this.sync();
  }
  private botPlayCard(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'mission' || s.missionPlays[b.id]) return;
    if (playMission(s, b, botMissionCard(s, b))) this.sync();
  }
  private botMark(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'assassination' || s.assassination.marks[b.id]) return;
    const target = botAssassinationMark(s, b);
    if (target && markAssassination(s, b, target)) this.broadcast();
  }
  private botShoot(b: Player) {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage !== 'assassination') return;
    const target = botAssassinate(s, b);
    if (target && assassinate(s, b, target)) this.sync();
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
    p = { id, name: cleanName(name), isHost, connected: true, role: null, character: null, avatar };
    this.state.players.push(p); return p;
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  phase deadline lives in the state itself, so the successor engine
   *  simply re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === 'playing') { this.armTurnTimer(); this.driveBots(); }
  }
  /** Stop a superseded engine (its room migrated to a successor host). */
  dispose() { this.clear(); }
  handle(player: Player, msg: any) {
    const s = this.state;
    switch (msg.action) {
      case 'setConfig': {
        if (!player.isHost || s.phase !== 'lobby') return;
        const c = msg.config as Partial<{
          turnSeconds: number; mode: string;
          avalon: Partial<{ percival: boolean; morgana: boolean; mordred: boolean; oberon: boolean }>;
        }> | undefined;
        if (!c) return;
        if (c.turnSeconds === 30 || c.turnSeconds === 60 || c.turnSeconds === 90 || c.turnSeconds === 0) s.config.turnSeconds = c.turnSeconds;
        if (c.mode === 'avalon' && s.config.mode !== 'avalon') {
          s.config.mode = 'avalon';
          // Switching Avalon on applies the headcount defaults; the
          // host can then flip individual characters.
          s.config.avalon = defaultAvalon(s.players.length);
        } else if (c.mode === 'resistance') {
          s.config.mode = 'resistance';
        }
        if (c.avalon && s.config.mode === 'avalon') {
          for (const k of ['percival', 'morgana', 'mordred', 'oberon'] as const) {
            if (typeof c.avalon[k] === 'boolean') setAvalonOption(s, k, c.avalon[k] as boolean);
          }
        }
        this.broadcast();
        break;
      }
      case 'startGame': {
        if (!player.isHost) return;
        if (s.phase !== 'lobby' && s.phase !== 'results') return;
        if (s.players.filter(p => p.connected).length < MIN_PLAYERS) return;
        this.clear();
        const st = this.state as { sessionGame?: number };
        st.sessionGame = (st.sessionGame ?? 0) + 1;
        startGame(s);
        this.sync();
        break;
      }
      case 'addBot': {
        if (!player.isHost || s.phase !== 'lobby') return;
        if (addBot(s)) { s.config.avalon = normalizeAvalon(s.players.length, s.config.avalon); this.broadcast(); }
        break;
      }
      case 'removeBot': {
        if (!player.isHost || s.phase !== 'lobby' || !msg.targetId) return;
        if (removeBot(s, String(msg.targetId))) { s.config.avalon = normalizeAvalon(s.players.length, s.config.avalon); this.broadcast(); }
        break;
      }
      case 'proposeTeam':
        if (Array.isArray(msg.teamIds) && proposeTeam(s, player, msg.teamIds.map(String))) this.sync();
        break;
      case 'vote':
        if ((msg.choice === 'approve' || msg.choice === 'reject') && vote(s, player, msg.choice as VoteChoice)) this.sync();
        break;
      case 'playMission':
        if ((msg.card === 'success' || msg.card === 'fail') && playMission(s, player, msg.card as MissionCard)) this.sync();
        break;
      case 'markAssassination':
        if (msg.targetId && markAssassination(s, player, String(msg.targetId))) this.broadcast();
        break;
      case 'assassinate':
        if (msg.targetId && assassinate(s, player, String(msg.targetId))) this.sync();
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
          s.phase = 'lobby'; s.leaderId = null; s.missionIndex = 0; s.stage = null;
          s.rejectCount = 0; s.proposedTeam = null; s.votes = {}; s.missionPlays = {};
          s.missions = []; s.winner = null; s.winReason = null; s.feed = []; s.turnEndsAt = null;
          s.assassination = { marks: {}, targetId: null, hit: null };
          s.players.forEach(p => { p.role = null; p.character = null; });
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
    // A disconnected player never holds the table: their open choice
    // resolves to its default at once (propose → auto-team, vote →
    // Approve, mission card → Success).
    if (s.phase === 'playing') {
      if (s.stage === 'propose' && s.leaderId === playerId) autoStep(s);
      else if (s.stage === 'vote') markVoted(s, playerId);
      else if (s.stage === 'mission') markPlayed(s, playerId);
      // A disconnected Assassin never stalls the endgame: the engine
      // shoots the most Merlin-like candidate at once.
      else if (s.stage === 'assassination' && assassinOf(s)?.id === playerId) autoStep(s);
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
