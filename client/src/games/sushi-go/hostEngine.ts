// Authoritative host engine — the SAME rules as games/sushi-go/logic.ts,
// run by the host player's browser in the peer/bus transports. All
// validation happens here; clients only send intents. Private snapshots
// leave the engine only through sendPriv(playerId, ...) — each transport
// must deliver them ONLY to that player (PeerJS: their data channel.
// MQTT: their ECDH-encrypted topic).
//
// The engine satisfies the platform's EngineLike surface (see
// client/src/transport/engines.ts) so the generic transports can run it
// without knowing Sushi Go from Uno, Ma Sói or Cheese Thief.
import {
  GameState, Player, createGame, startGame, startRound, publicState, privateState,
  pickCards, autoPick, maybeResolve, advanceAfterRoundEnd, addBot, removeBot, MIN_PLAYERS, MAX_PLAYERS,
} from '../../../../games/sushi-go/logic';
import { botPick } from '../../../../games/sushi-go/bots';
import type { Config } from '../../../../games/sushi-go/logic';

export type Pub = ReturnType<typeof publicState>;
export type Priv = ReturnType<typeof privateState>;

export interface EngineHooks {
  sendPub(pub: Pub): void;
  sendPriv(playerId: string, priv: Priv): void;
  /** Out-of-band error signal to one player (e.g. 'KICKED'). Optional. */
  sendError?(playerId: string, msg: string): void;
}

const cleanName = (n: string) => n.replace(/[<>]/g, '').trim().slice(0, 20) || 'Sushi';

export class HostEngine {
  state: GameState;
  timers: ReturnType<typeof setTimeout>[] = [];
  lastChat = new Map<string, number>();
  /** Bot picks already scheduled (one key per turn). driveBots() re-runs
   *  after every broadcast, so without this a bot would collect a new
   *  timer on every state change. */
  private botPending = new Set<string>();
  constructor(code: string, private hooks: EngineHooks) { this.state = createGame(code); }
  private later(ms: number, fn: () => void) { this.timers.push(setTimeout(fn, ms)); }
  private clear() { this.timers.forEach(clearTimeout); this.timers = []; this.botPending.clear(); }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    // Bots live inside the engine — they read the state directly and have
    // no connection to send a private snapshot to.
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Make sure every bot that owes a pick has one scheduled. Called
   *  after every broadcast, so a bot whose timer was wiped by a phase
   *  transition is simply re-scheduled. Delays are human-like on
   *  purpose: an instant bot betrays that it is a bot. */
  private driveBots() {
    const s = this.state;
    if (s.phase !== 'playing') return;
    for (const b of s.players) {
      if (!b.isBot || !b.connected || s.picks[b.id] || !b.hand.length) continue;
      const key = `pick:${s.round}:${s.turnCount}:${b.id}`;
      if (this.botPending.has(key)) continue;
      this.botPending.add(key);
      this.later(900 + Math.random() * 1600, () => {
        this.botPending.delete(key);
        const st = this.state;
        if (st.phase !== 'playing' || st.picks[b.id] || !b.hand.length) return;
        const pick = botPick(st, b);
        if (pick.cardIds.length && pickCards(st, b, pick.cardIds, pick.useChopsticks)) this.sync();
      });
    }
  }
  private sync() { this.armTimers(); this.broadcast(); }
  /** The pick clock re-arms from pickEndsAt after every broadcast; on
   *  expiry everyone without a pick gets a random card. pickSeconds 0
   *  ("Tự do", design v56) means no clock: pickEndsAt stays null and
   *  this arm is a no-op — one AFK player can then hold the table, by
   *  the host's explicit choice. */
  private armTimers() {
    this.clear();
    const s = this.state;
    if (s.phase !== 'playing' || !s.pickEndsAt) return;
    const ms = Math.max(0, s.pickEndsAt - Date.now());
    this.later(ms, () => {
      if (this.state.phase !== 'playing') return;
      autoPick(this.state);
      this.sync();
    });
  }
  addPlayer(id: string, name: string, isHost: boolean, avatar?: string): Player {
    let p = this.state.players.find(x => x.id === id);
    if (p) { p.connected = true; if (avatar) p.avatar = avatar; return p; }
    if (this.state.phase !== 'lobby') {
      // Closed-tab rejoin (H1): the tab's client id lives in
      // sessionStorage, so a fresh tab gets a NEW id and can never match
      // the seat by id. Adopt the single disconnected seat with this
      // exact name instead — hand, tableau, puddings and score survive.
      // A name that matches no vacant seat is NOT a player: say so
      // (GAME_STARTED) instead of silently adding a card-less seat
      // mid-draft. The transports ignore this return value; the guest
      // sees the error, not a seat.
      const seats = this.state.players.filter(x => !x.connected && x.name === cleanName(name));
      if (seats.length === 1) {
        p = seats[0];
        const oldId = p.id;
        p.id = id;
        p.connected = true;
        if (avatar) p.avatar = avatar;
        // A pick recorded under the stale id (picked, then the tab
        // closed before the turn resolved) still counts.
        if (this.state.picks[oldId]) { this.state.picks[id] = this.state.picks[oldId]; delete this.state.picks[oldId]; }
        return p;
      }
      this.hooks.sendError?.(id, 'GAME_STARTED');
      return { id, name: cleanName(name), isHost: false, connected: false, hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0, avatar };
    }
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0, avatar };
    this.state.players.push(p); return p;
  }
  startRound() {
    this.clear();
    const s = this.state;
    s.phase = 'playing';
    startRound(s);
    this.sync();
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  deadline lives in the state itself, so the successor engine simply
   *  re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === 'playing') { this.armTimers(); this.driveBots(); }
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
        if (typeof c.pickSeconds === 'number' && [20, 30, 45, 0].includes(c.pickSeconds)) s.config.pickSeconds = c.pickSeconds as 20 | 30 | 45 | 0;
        if (typeof c.passRightRound2 === 'boolean') s.config.passRightRound2 = c.passRightRound2;
        this.broadcast();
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
        // After round 3 this finishes the game (puddings + winners) from
        // the round-3 breakdown instead of dealing a round 4 (M4).
        if (advanceAfterRoundEnd(s)) this.sync();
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
      case 'pickCards': {
        if (!Array.isArray(msg.cardIds) || msg.cardIds.length === 0) return;
        if (pickCards(s, player, msg.cardIds.map(String), !!msg.useChopsticks)) this.sync();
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
          s.round = 1; s.phase = 'lobby'; s.pickEndsAt = null; s.picks = {};
          s.roundScores = []; s.puddingScores = {}; s.winners = null;
          s.players.forEach(p => { p.hand = []; p.tableau = []; p.dipped = []; p.puddings = []; p.score = 0; });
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
      // Host migrates to a connected human when one is left.
      const next = s.players.find(x => x.connected && !x.isBot && x.id !== playerId)
        ?? s.players.find(x => x.connected && x.id !== playerId);
      if (next) s.players.forEach(x => { x.isHost = x.id === next.id; });
    }
    // A disconnected player never holds the table: if every connected
    // player has already picked, their pick is filled in at once.
    if (s.phase === 'playing') maybeResolve(s);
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
    if (this.state.phase === 'playing' || this.state.phase === 'roundEnd') {
      return this.state.players.some(p => !p.connected) ? 'ok' : 'started';
    }
    return 'started';
  }
}
