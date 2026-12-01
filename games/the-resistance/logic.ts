// The Resistance — rules engine. One source of truth for the game's
// rules, used by the browser host
// (client/src/games/the-resistance/hostEngine.ts). The dedicated
// Socket.IO server does NOT run this game yet (GAME_NOT_SUPPORTED); the
// public MQTT/PeerJS transports use the browser host engine.
//
// The Resistance, Indie Boards & Cards 2010 (Don Eskridge), base game
// only, 5–10 players. Hidden roles: Resistance Operatives vs Spies
// (spies know each other; Resistance knows only how many spies there
// are). Five missions, each with a fixed team size per player count.
// A mission has two phases: the Leader proposes a team, everyone votes
// Approve/Reject in secret and the votes are revealed simultaneously —
// majority approves, a tie rejects, leadership passes clockwise on a
// rejection, and five consecutive rejections in one mission hand the
// game to the Spies. Then the team members secretly play a Success or
// Fail card (Resistance MUST play Success; spies may play either) —
// one Fail fails the mission, except mission 4 in games of 7+ players,
// which needs at least two Fails. Only the NUMBER of Fail cards is
// revealed, never who played them. First side to three missions wins.
// Plot cards ("The Plot Thickens"), the Targeting and Blind Spies
// variants, and Avalon roles are NOT in v1. Engine-side bots
// (bots.ts) can fill seats so a table can start short-handed.
export type Role = 'resistance' | 'spy';
export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'propose' | 'vote' | 'mission';
export type VoteChoice = 'approve' | 'reject';
export type MissionCard = 'success' | 'fail';
export type MissionResult = 'success' | 'fail';
export type Winner = 'resistance' | 'spies';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;
export const MISSION_COUNT = 5;
export const REJECT_LIMIT = 5;
export const WIN_MISSIONS = 3;

/** [resistance, spies] by player count (official rulebook chart). */
export const ROLE_TABLE: Record<number, [number, number]> = {
  5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4],
};
/** Team size per mission (index 0–4) by player count (official chart). */
export const TEAM_SIZES: Record<number, number[]> = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5],
};

export function teamSizeFor(playerCount: number, missionIndex: number): number {
  return TEAM_SIZES[playerCount]?.[missionIndex] ?? 0;
}
/** Fails needed to fail a mission: 2 on mission 4 (index 3) in games of
 *  7+ players, 1 everywhere else (official rulebook note). */
export function failsNeeded(playerCount: number, missionIndex: number): number {
  return missionIndex === 3 && playerCount >= 7 ? 2 : 1;
}

export interface Config { turnSeconds: 30 | 60 | 90 | 0 }
/** turnSeconds 0 = "Tự do": no phase clock, turnEndsAt stays null. */
export const DEFAULT_CONFIG: Config = { turnSeconds: 60 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  role: Role | null;
  /** Engine-side bot (added by the host in the lobby; always connected,
   *  counts toward the 5-player minimum so a table can start short). */
  isBot?: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface MissionRecord {
  team: string[];
  leaderId: string;
  /** Votes as cast (revealed once the vote closes). */
  votes: Record<string, VoteChoice>;
  /** Number of Fail cards played (revealed once the mission resolves). */
  fails: number | null;
  result: MissionResult | null;
}

export type FeedKind =
  | 'proposed' | 'vote-approved' | 'vote-rejected' | 'mission-success'
  | 'mission-fail' | 'win';
export interface FeedEntry {
  kind: FeedKind;
  by?: string; team?: string[]; approves?: number; rejects?: number;
  fails?: number; winner?: Winner;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  leaderId: string | null;
  missionIndex: number;
  stage: Stage | null;
  /** Consecutive rejected teams in the CURRENT mission (vote track). */
  rejectCount: number;
  proposedTeam: string[] | null;
  /** Votes cast in the open vote (secret until every vote is in). */
  votes: Record<string, VoteChoice>;
  /** Mission cards played by team members (secret until resolved). */
  missionPlays: Record<string, MissionCard>;
  missions: MissionRecord[];
  feed: FeedEntry[];
  winner: Winner | null;
  /** Which game of the session this is (1-based). */
  round: number;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], leaderId: null, missionIndex: 0, stage: null,
    rejectCount: 0, proposedTeam: null, votes: {}, missionPlays: {},
    missions: [], feed: [], winner: null, round: 0, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
/** Next player clockwise from `fromId` in seat order (skipping nobody:
 *  leadership always passes to the next seat, connected or not — a
 *  disconnected leader's proposal is auto-made, see autoStep). */
function nextLeaderId(s: GameState, fromId: string | null): string | null {
  if (!s.players.length) return null;
  const idx = s.players.findIndex(p => p.id === fromId);
  const start = idx < 0 ? 0 : idx + 1;
  for (let step = 0; step < s.players.length; step++) {
    const cand = s.players[(start + step) % s.players.length];
    if (cand) return cand.id;
  }
  return null;
}

function pushFeed(s: GameState, e: FeedEntry): void {
  s.feed = [e, ...s.feed].slice(0, 8);
}

function armClock(s: GameState): void {
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1000 : null;
}

/** Bot names (Vietnamese first names — the UI badges them BOT). */
export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

/** Monotonic suffix so two bots added in the same millisecond (or with
 *  a seeded rng in tests) can never share an id. */
let botSeq = 0;

/** Add an engine-side bot to the lobby (host only). Returns the bot, or
 *  null when the room is full. Bots are always "connected" and count
 *  toward the minimum player count, so a table can start short-handed
 *  (The Resistance needs 5 — the steepest barrier on the hub). */
export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, role: null, isBot: true,
  };
  s.players.push(bot);
  return bot;
}

export function removeBot(s: GameState, id: string): boolean {
  const p = s.players.find(x => x.id === id);
  if (!p || !p.isBot) return false;
  s.players = s.players.filter(x => x.id !== id);
  return true;
}

/** Set up a fresh game: shuffle roles per the official table, pick a
 *  random first leader, open mission 1 in the propose stage. */
export function startGame(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  const [nRes, nSpy] = ROLE_TABLE[n] ?? [0, 0];
  const roles: Role[] = shuffle([...Array<Role>(nRes).fill('resistance'), ...Array<Role>(nSpy).fill('spy')], rng);
  s.players.forEach((p, i) => { p.role = roles[i] ?? 'resistance'; });
  s.missionIndex = 0;
  s.rejectCount = 0;
  s.proposedTeam = null;
  s.votes = {};
  s.missionPlays = {};
  s.missions = [];
  s.feed = [];
  s.winner = null;
  s.round += 1;
  s.phase = 'playing';
  s.leaderId = s.players[Math.floor(rng() * s.players.length)]?.id ?? null;
  s.stage = 'propose';
  armClock(s);
}

function endGame(s: GameState, winner: Winner): void {
  s.winner = winner;
  s.phase = 'results';
  s.stage = null;
  s.turnEndsAt = null;
  s.proposedTeam = null;
  s.votes = {};
  s.missionPlays = {};
  pushFeed(s, { kind: 'win', winner });
}

function winsOf(s: GameState, result: MissionResult): number {
  return s.missions.filter(m => m.result === result).length;
}

/** The leader proposes a team of exactly the mission's size. */
export function proposeTeam(s: GameState, player: Player, teamIds: string[], rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'propose') return false;
  if (s.leaderId !== player.id) return false;
  const size = teamSizeFor(s.players.length, s.missionIndex);
  if (teamIds.length !== size) return false;
  if (new Set(teamIds).size !== teamIds.length) return false;
  if (teamIds.some(id => !byId(s, id))) return false;
  s.proposedTeam = [...teamIds];
  s.votes = {};
  s.stage = 'vote';
  armClock(s);
  pushFeed(s, { kind: 'proposed', by: player.id, team: [...teamIds] });
  return true;
}

/** Cast one vote. When every connected player has voted, the votes are
 *  revealed at once (rulebook: "all players flip over their Vote Tokens
 *  so everyone can see how they Voted"). Majority approves; a tie is a
 *  rejection. */
export function vote(s: GameState, player: Player, choice: VoteChoice, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'vote' || !s.proposedTeam) return false;
  if (s.votes[player.id]) return false;
  if (choice !== 'approve' && choice !== 'reject') return false;
  s.votes[player.id] = choice;
  const voters = connectedPlayers(s);
  if (!voters.every(p => s.votes[p.id])) return true;
  resolveVote(s, rng);
  return true;
}

function resolveVote(s: GameState, rng: () => number = Math.random): void {
  const team = s.proposedTeam ?? [];
  const votes = { ...s.votes };
  const approves = Object.values(votes).filter(v => v === 'approve').length;
  const rejects = Object.values(votes).filter(v => v === 'reject').length;
  // The record keeps the vote; the mission phase starts with a clean
  // vote map so a later reveal cannot leak a stale ballot.
  s.missions[s.missionIndex] = {
    team: [...team], leaderId: s.leaderId ?? '', votes, fails: null, result: null,
  };
  s.votes = {};
  if (approves > rejects) {
    pushFeed(s, { kind: 'vote-approved', by: s.leaderId ?? undefined, team: [...team], approves, rejects });
    s.stage = 'mission';
    s.missionPlays = {};
    armClock(s);
    return;
  }
  pushFeed(s, { kind: 'vote-rejected', by: s.leaderId ?? undefined, team: [...team], approves, rejects });
  s.rejectCount += 1;
  if (s.rejectCount >= REJECT_LIMIT) {
    endGame(s, 'spies');
    return;
  }
  s.leaderId = nextLeaderId(s, s.leaderId);
  s.proposedTeam = null;
  s.stage = 'propose';
  armClock(s);
}

/** Play a mission card. Resistance MUST play Success (rulebook) — a Fail
 *  from a Resistance player is rejected. When the whole team has played,
 *  the cards resolve: the fail count (only) is revealed. */
export function playMission(s: GameState, player: Player, card: MissionCard, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'mission' || !s.proposedTeam) return false;
  if (!s.proposedTeam.includes(player.id)) return false;
  if (s.missionPlays[player.id]) return false;
  if (card !== 'success' && card !== 'fail') return false;
  if (player.role === 'resistance' && card === 'fail') return false;
  s.missionPlays[player.id] = card;
  if (!s.proposedTeam.every(id => s.missionPlays[id])) return true;
  resolveMission(s, rng);
  return true;
}

function resolveMission(s: GameState, rng: () => number = Math.random): void {
  const team = s.proposedTeam ?? [];
  const fails = team.filter(id => s.missionPlays[id] === 'fail').length;
  const result: MissionResult = fails >= failsNeeded(s.players.length, s.missionIndex) ? 'fail' : 'success';
  const rec = s.missions[s.missionIndex];
  if (rec) { rec.fails = fails; rec.result = result; }
  s.missionPlays = {};
  s.proposedTeam = null;
  pushFeed(s, result === 'success'
    ? { kind: 'mission-success', team: [...team], fails }
    : { kind: 'mission-fail', team: [...team], fails });
  if (winsOf(s, result) >= WIN_MISSIONS) {
    endGame(s, result === 'success' ? 'resistance' : 'spies');
    return;
  }
  s.missionIndex += 1;
  s.rejectCount = 0;
  s.leaderId = nextLeaderId(s, s.leaderId);
  s.stage = 'propose';
  armClock(s);
}

/** Mark one player as having cast the default vote (used when they
 *  disconnect mid-vote: a disconnected player never holds the table). */
export function markVoted(s: GameState, playerId: string, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || s.stage !== 'vote' || !s.proposedTeam) return;
  if (s.votes[playerId]) return;
  s.votes[playerId] = 'approve';
  if (connectedPlayers(s).every(p => s.votes[p.id])) resolveVote(s, rng);
}

/** Mark one team member as having played the default mission card. */
export function markPlayed(s: GameState, playerId: string, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || s.stage !== 'mission' || !s.proposedTeam) return;
  if (!s.proposedTeam.includes(playerId) || s.missionPlays[playerId]) return;
  s.missionPlays[playerId] = 'success';
  if (s.proposedTeam.every(id => s.missionPlays[id])) resolveMission(s, rng);
}

/** The phase timer's default for a forgotten action (the platform's
 *  rule: a forgotten action gets a sensible default, never a silent
 *  skip). */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  switch (s.stage) {
    case 'propose': {
      // Default team: the leader + the next seats clockwise until the
      // team is full — the leader is on their own team, as usual.
      const leader = byId(s, s.leaderId);
      if (!leader) return;
      const size = teamSizeFor(s.players.length, s.missionIndex);
      const team: string[] = [leader.id];
      const idx = s.players.findIndex(p => p.id === leader.id);
      for (let step = 1; team.length < size && step <= s.players.length; step++) {
        const cand = s.players[(idx + step) % s.players.length];
        if (cand && !team.includes(cand.id)) team.push(cand.id);
      }
      proposeTeam(s, leader, team, rng);
      return;
    }
    case 'vote': {
      // Everyone still to vote approves (keeps the game moving; a
      // default Reject would stall the vote track).
      for (const p of connectedPlayers(s)) {
        if (!s.votes[p.id]) s.votes[p.id] = 'approve';
      }
      resolveVote(s, rng);
      return;
    }
    case 'mission': {
      // Everyone still to play plays Success — the safe default for a
      // spy (never self-exposes) and the only legal card for Resistance.
      for (const id of s.proposedTeam ?? []) {
        if (!s.missionPlays[id]) s.missionPlays[id] = 'success';
      }
      resolveMission(s, rng);
      return;
    }
  }
}

/* ---------- state views ---------- */

/** Public state: NEVER contains roles, individual votes before the
 *  reveal, or who played which mission card. At results, roles are
 *  revealed for everyone (the endgame reveal). */
export function publicState(s: GameState) {
  const results = s.phase === 'results';
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    leaderId: s.leaderId, missionIndex: s.missionIndex, stage: s.stage,
    rejectCount: s.rejectCount, proposedTeam: s.proposedTeam,
    /** How many have voted — never who voted what while open. */
    votesCast: Object.keys(s.votes).length,
    /** Who has voted / played (participation only, never the choice). */
    votedIds: Object.keys(s.votes),
    missionPlaysCast: Object.keys(s.missionPlays).length,
    missionPlayedIds: Object.keys(s.missionPlays),
    missions: s.missions.map(m => ({
      team: m.team, leaderId: m.leaderId,
      votes: m.votes, fails: m.fails, result: m.result,
    })),
    feed: s.feed,
    winner: s.winner,
    round: s.round,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost, connected: p.connected,
      isBot: !!p.isBot,
      role: results ? p.role : null,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    myRole: me.role,
    /** Spies know each other (the reveal script, digital form). */
    fellowSpies: me.role === 'spy' ? s.players.filter(p => p.role === 'spy' && p.id !== me.id).map(p => p.id) : [],
  };
}
