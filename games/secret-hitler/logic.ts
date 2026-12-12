// Secret Hitler — rules engine. One source of truth for the game's
// rules, used by the browser host
// (client/src/games/secret-hitler/hostEngine.ts). The dedicated
// Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED); the
// public MQTT/PeerJS transports use the browser host engine.
//
// Secret Hitler, Goat, Wolf & Cabbage 2016 (Max Temkin, Mike
// Boxleiter, Tommy Maranges; art Mackenzie Schubert), 5–10 players.
// CC BY-NC-SA 4.0 — non-commercial fan implementation. Rules verified
// 2026-12-12 against the official rulebook PDF
// (secrethitler.com/assets/Secret_Hitler_Rules.pdf), cross-checked
// with boardgamemate, Wikipedia and victorz.ca — all agree.
//
// Hidden roles: Liberals (majority, know nothing) vs Fascists (know
// each other and Hitler) plus Hitler (at 5–6 players Hitler knows the
// Fascist and vice versa; at 7–10 Hitler knows no Fascist). Policy
// deck: 6 Liberal + 11 Fascist tiles. Each round: the President
// nominates a Chancellor (last elected President + Chancellor are
// term-limited — at 5 players alive only the last Chancellor is),
// everyone votes Ja!/Nein simultaneously, strict majority of LIVING
// players elects. The President draws 3 tiles, discards 1 in secret,
// passes 2 to the Chancellor, who discards 1 and enacts the last.
// Three failed elections in a row = chaos: the top tile is enacted,
// its power ignored, tracker resets, term limits forgotten. A
// Fascist enactment may grant the President a power (Investigate
// Loyalty / Call Special Election / Policy Peek / Execution — the
// board depends on player count). After 5 Fascist Policies the
// Chancellor may ask to veto; if the President agrees both tiles are
// discarded and the tracker advances. Liberals win with 5 Liberal
// Policies or by executing Hitler; Fascists win with 6 Fascist
// Policies or by electing Hitler Chancellor after 3 Fascist Policies.
//
// Engine-side bots (bots.ts) fill seats so a table can start
// short-handed; they decide from their night sight + their own
// investigation results and drawn tiles + the public record only.
export type Role = 'liberal' | 'fascist' | 'hitler';
export type Party = 'liberal' | 'fascist';
export type Policy = 'liberal' | 'fascist';
export type Phase = 'lobby' | 'playing' | 'results';
export type Stage =
  | 'nominate' | 'vote' | 'presidentDiscard' | 'chancellorDiscard' | 'veto' | 'power';
export type Power = 'investigate' | 'special' | 'peek' | 'execute';
export type VoteChoice = 'ja' | 'nein';
export type Winner = 'liberal' | 'fascist';
export type WinReason =
  | 'liberal-policies' | 'fascist-policies' | 'hitler-chancellor' | 'hitler-executed';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;
export const LIBERAL_TO_WIN = 5;
export const FASCIST_TO_WIN = 6;
export const HITLER_CHANCELLOR_AFTER = 3;
export const VETO_AFTER = 5;
export const FAIL_LIMIT = 3;
export const DECK_LIBERAL = 6;
export const DECK_FASCIST = 11;

/** [liberals, ordinary fascists] by player count (official table;
 *  Hitler is one extra Fascist seat on top). */
export const ROLE_TABLE: Record<number, [number, number]> = {
  5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3],
};
/** Presidential power granted by the Nth enacted Fascist Policy, by
 *  board (player count). Null = no power on that space. */
export const POWER_TABLE: Record<number, (Power | null)[]> = {
  5: [null, null, 'peek', 'execute', 'execute'],
  6: [null, null, 'peek', 'execute', 'execute'],
  7: [null, 'investigate', 'special', 'execute', 'execute'],
  8: [null, 'investigate', 'special', 'execute', 'execute'],
  9: ['investigate', 'investigate', 'special', 'execute', 'execute'],
  10: ['investigate', 'investigate', 'special', 'execute', 'execute'],
};

export function powerFor(playerCount: number, fascistEnacted: number): Power | null {
  const row = POWER_TABLE[playerCount];
  if (!row || fascistEnacted < 1 || fascistEnacted > row.length) return null;
  return row[fascistEnacted - 1] ?? null;
}

export interface Config { turnSeconds: 30 | 60 | 90 | 0 }
/** turnSeconds 0 = "Tự do": no phase clock, turnEndsAt stays null. */
export const DEFAULT_CONFIG: Config = { turnSeconds: 60 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  role: Role | null;
  alive: boolean;
  /** Engine-side bot (added by the host in the lobby; always connected,
   *  counts toward the 5-player minimum so a table can start short). */
  isBot?: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type RecordResult = 'passed' | 'failed' | 'chaos' | 'veto';
export interface RoundRecord {
  presidentId: string;
  chancellorId: string | null;
  /** Ballots as cast (revealed once the vote closes). */
  votes: Record<string, VoteChoice>;
  result: RecordResult;
  enacted: Policy | null;
  power: Power | null;
}

export type FeedKind =
  | 'nominated' | 'vote-passed' | 'vote-failed' | 'policy' | 'chaos'
  | 'veto' | 'power' | 'executed' | 'win';
export interface FeedEntry {
  kind: FeedKind;
  by?: string; target?: string; team?: string[];
  policy?: Policy; power?: Power;
  ja?: number; nein?: number;
  winner?: Winner;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  presidentId: string | null;
  chancellorId: string | null;
  /** Chancellor candidate during nominate/vote. */
  candidateId: string | null;
  lastPresidentId: string | null;
  lastChancellorId: string | null;
  /** Special Election: after the special round the presidency returns
   *  to the next living player after this president (the caller). */
  specialReturnTo: string | null;
  liberalEnacted: number;
  fascistEnacted: number;
  /** The policy deck (secret order) and the face-down discard pile. */
  deck: Policy[];
  discardPile: Policy[];
  /** Consecutive failed elections (0–3). */
  tracker: number;
  stage: Stage | null;
  /** Ballots cast in the open vote (secret until every living player
   *  has voted). */
  votes: Record<string, VoteChoice>;
  /** The President's 3 drawn tiles (secret — president only). */
  presidentHand: Policy[];
  /** The Chancellor's 2 tiles (secret — chancellor only). */
  chancellorHand: Policy[];
  /** The 2 tiles the President passed (the President's memory of the
   *  session — president only, used for the veto decision). */
  passedPolicies: Policy[];
  vetoRequested: boolean;
  /** One veto ask per legislative session. */
  vetoRefused: boolean;
  pendingPower: Power | null;
  /** Investigation targets (public — announced at the table). */
  investigated: string[];
  /** Investigation results, per investigating President (secret —
   *  each President sees only their own). Target → party (Hitler
   *  reads "fascist": only the Party Membership card is shown). */
  investigations: Record<string, Record<string, Party>>;
  /** The last power used (public shell; the peek tiles and the
   *  investigation party ride only in privateState, to the acting
   *  President). Lets the President's client show the result modal
   *  right after the round advances. */
  lastPower: {
    kind: Power; byId: string; targetId: string | null;
    party?: Party; policies?: Policy[]; roundNo: number;
  } | null;
  records: RoundRecord[];
  feed: FeedEntry[];
  winner: Winner | null;
  winReason: WinReason | null;
  /** Round counter (1-based, one per presidency). */
  roundNo: number;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], presidentId: null, chancellorId: null, candidateId: null,
    lastPresidentId: null, lastChancellorId: null, specialReturnTo: null,
    liberalEnacted: 0, fascistEnacted: 0, deck: [], discardPile: [],
    tracker: 0, stage: null, votes: {},
    presidentHand: [], chancellorHand: [], passedPolicies: [],
    vetoRequested: false, vetoRefused: false, pendingPower: null,
    investigated: [], investigations: {}, lastPower: null,
    records: [], feed: [], winner: null, winReason: null,
    roundNo: 0, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const alivePlayers = (s: GameState) => s.players.filter(p => p.alive);
const aliveCount = (s: GameState) => alivePlayers(s).length;
/** Next LIVING player clockwise from `fromId` in seat order. */
function nextLivingId(s: GameState, fromId: string | null): string | null {
  const alive = alivePlayers(s);
  if (!alive.length) return null;
  const idx = s.players.findIndex(p => p.id === fromId);
  const start = idx < 0 ? 0 : idx + 1;
  for (let step = 0; step < s.players.length; step++) {
    const cand = s.players[(start + step) % s.players.length];
    if (cand && cand.alive) return cand.id;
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
 *  null when the room is full. */
export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, role: null, alive: true, isBot: true,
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

/** If fewer than `min` tiles remain in the deck, shuffle the discard
 *  pile in (rulebook: shuffle them together, never stack discards on
 *  top). The reshuffle is silent — discards stay hidden. */
function ensureDeck(s: GameState, min: number, rng: () => number = Math.random): void {
  if (s.deck.length >= min) return;
  s.deck = shuffle([...s.deck, ...s.discardPile], rng);
  s.discardPile = [];
}

/** Set up a fresh game: shuffle roles per the official table, build
 *  the 17-tile policy deck, pick a random first President, open the
 *  nomination stage. */
export function startGame(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  const [nLib, nFas] = ROLE_TABLE[n] ?? [0, 0];
  const roles: Role[] = shuffle(
    [...Array<Role>(nLib).fill('liberal'), ...Array<Role>(nFas).fill('fascist'), 'hitler'],
    rng,
  );
  s.players.forEach((p, i) => { p.role = roles[i] ?? 'liberal'; p.alive = true; });
  s.deck = shuffle(
    [...Array<Policy>(DECK_LIBERAL).fill('liberal'), ...Array<Policy>(DECK_FASCIST).fill('fascist')],
    rng,
  );
  s.discardPile = [];
  s.liberalEnacted = 0;
  s.fascistEnacted = 0;
  s.tracker = 0;
  s.lastPresidentId = null;
  s.lastChancellorId = null;
  s.specialReturnTo = null;
  s.votes = {};
  s.presidentHand = [];
  s.chancellorHand = [];
  s.passedPolicies = [];
  s.vetoRequested = false;
  s.vetoRefused = false;
  s.pendingPower = null;
  s.investigated = [];
  s.investigations = {};
  s.lastPower = null;
  s.records = [];
  s.feed = [];
  s.winner = null;
  s.winReason = null;
  s.roundNo = 1;
  s.phase = 'playing';
  s.presidentId = s.players[Math.floor(rng() * s.players.length)]?.id ?? null;
  s.chancellorId = null;
  s.candidateId = null;
  s.stage = 'nominate';
  armClock(s);
}

export function startError(s: GameState): string | null {
  if (s.players.length < MIN_PLAYERS) return `Cần ít nhất ${MIN_PLAYERS} người`;
  if (s.players.length > MAX_PLAYERS) return `Tối đa ${MAX_PLAYERS} người`;
  return null;
}

function endGame(s: GameState, winner: Winner, reason: WinReason): void {
  s.winner = winner;
  s.winReason = reason;
  s.phase = 'results';
  s.stage = null;
  s.turnEndsAt = null;
  s.pendingPower = null;
  s.presidentHand = [];
  s.chancellorHand = [];
  s.passedPolicies = [];
  s.vetoRequested = false;
  pushFeed(s, { kind: 'win', winner });
}

/** Players the President may nominate as Chancellor: living, not the
 *  President, not term-limited. Term limits: the last ELECTED
 *  President and Chancellor — except when only 5 players remain
 *  alive, when only the last Chancellor is ineligible (rulebook "ON
 *  ELIGIBILITY"). Safety valve for the <5-alive edge (repeated
 *  executions): if the limits leave nobody, they are ignored. */
export function eligibleChancellorIds(s: GameState): string[] {
  const pres = s.presidentId;
  const limited = new Set<string>();
  if (aliveCount(s) === 5) {
    if (s.lastChancellorId) limited.add(s.lastChancellorId);
  } else {
    if (s.lastPresidentId) limited.add(s.lastPresidentId);
    if (s.lastChancellorId) limited.add(s.lastChancellorId);
  }
  const pool = alivePlayers(s).filter(p => p.id !== pres && !limited.has(p.id));
  if (pool.length) return pool.map(p => p.id);
  return alivePlayers(s).filter(p => p.id !== pres).map(p => p.id);
}

export const vetoAvailable = (s: GameState): boolean => s.fascistEnacted >= VETO_AFTER;

/** Public-record suspicion per player id: higher = more likely a
 *  Fascist. A Fascist enactment implicates its President + Chancellor
 *  (they chose it); a Liberal one clears them a little. Approving a
 *  government that enacted Fascist adds a mark; rejecting a Liberal
 *  government adds a smaller one. Chaos enactments blame nobody. */
export function suspicionScores(s: GameState): Map<string, number> {
  const score = new Map<string, number>();
  const add = (id: string, v: number) => score.set(id, (score.get(id) ?? 0) + v);
  for (const p of s.players) score.set(p.id, 0);
  for (const r of s.records) {
    if (r.result !== 'passed' || !r.enacted) continue;
    if (r.enacted === 'fascist') {
      add(r.presidentId, 1.2);
      if (r.chancellorId) add(r.chancellorId, 1.2);
      for (const [id, v] of Object.entries(r.votes)) if (v === 'ja') add(id, 0.3);
    } else {
      add(r.presidentId, -0.8);
      if (r.chancellorId) add(r.chancellorId, -0.8);
      for (const [id, v] of Object.entries(r.votes)) if (v === 'nein') add(id, 0.2);
    }
  }
  return score;
}

/** Advance to the next presidency: clockwise to the next living
 *  player — or, after a Special Election round, to the next living
 *  player after the President who called it (rulebook: the placard
 *  returns to the left of the caller). */
function advancePresident(s: GameState): void {
  const from = s.specialReturnTo ?? s.presidentId;
  s.presidentId = nextLivingId(s, from);
  s.specialReturnTo = null;
  s.chancellorId = null;
  s.candidateId = null;
  s.presidentHand = [];
  s.chancellorHand = [];
  s.passedPolicies = [];
  s.vetoRequested = false;
  s.vetoRefused = false;
  s.pendingPower = null;
  s.roundNo += 1;
  s.stage = 'nominate';
  armClock(s);
}

/** The President nominates a Chancellor candidate. */
export function nominate(s: GameState, player: Player, candidateId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'nominate') return false;
  if (s.presidentId !== player.id || !player.alive) return false;
  if (!eligibleChancellorIds(s).includes(candidateId)) return false;
  s.candidateId = candidateId;
  s.votes = {};
  s.stage = 'vote';
  armClock(s);
  pushFeed(s, { kind: 'nominated', by: player.id, target: candidateId });
  return true;
}

/** Cast one ballot. Ballots stay secret until every LIVING player has
 *  voted, then they are revealed at once (rulebook: "reveal your
 *  Ballot cards simultaneously"). Strict majority Ja (> half of living
 *  players) elects; a tie or majority Nein fails. */
export function vote(s: GameState, player: Player, choice: VoteChoice): boolean {
  if (s.phase !== 'playing' || s.stage !== 'vote' || !s.candidateId) return false;
  if (!player.alive) return false;
  if (s.votes[player.id]) return false;
  if (choice !== 'ja' && choice !== 'nein') return false;
  s.votes[player.id] = choice;
  if (!alivePlayers(s).every(p => s.votes[p.id])) return true;
  resolveVote(s);
  return true;
}

function resolveVote(s: GameState, rng: () => number = Math.random): void {
  const votes = { ...s.votes };
  const ja = Object.values(votes).filter(v => v === 'ja').length;
  const nein = Object.values(votes).filter(v => v === 'nein').length;
  const alive = aliveCount(s);
  s.votes = {};
  if (ja > alive / 2) {
    // Elected.
    s.lastPresidentId = s.presidentId;
    s.lastChancellorId = s.candidateId;
    s.chancellorId = s.candidateId;
    s.candidateId = null;
    s.records.push({
      presidentId: s.presidentId ?? '', chancellorId: s.chancellorId,
      votes, result: 'passed', enacted: null, power: null,
    });
    pushFeed(s, { kind: 'vote-passed', by: s.presidentId ?? undefined, target: s.chancellorId ?? undefined, ja, nein });
    // Hitler as Chancellor after 3+ Fascist Policies: Fascists win now.
    const chancellor = byId(s, s.chancellorId);
    if (s.fascistEnacted >= HITLER_CHANCELLOR_AFTER && chancellor?.role === 'hitler') {
      endGame(s, 'fascist', 'hitler-chancellor');
      return;
    }
    // Legislative session: the President draws 3 tiles.
    ensureDeck(s, 3, rng);
    s.presidentHand = s.deck.splice(0, 3);
    s.stage = 'presidentDiscard';
    armClock(s);
    return;
  }
  // Failed: tracker advances, presidency passes clockwise.
  s.records.push({
    presidentId: s.presidentId ?? '', chancellorId: s.candidateId,
    votes, result: 'failed', enacted: null, power: null,
  });
  pushFeed(s, { kind: 'vote-failed', by: s.presidentId ?? undefined, target: s.candidateId ?? undefined, ja, nein });
  s.chancellorId = null;
  s.candidateId = null;
  s.tracker += 1;
  if (s.tracker >= FAIL_LIMIT) {
    chaosEnact(s, rng);
    return;
  }
  advancePresident(s);
}

/** Chaos: three failed elections in a row — reveal and enact the top
 *  Policy, ignore its power, reset the tracker, forget term limits. */
function chaosEnact(s: GameState, rng: () => number = Math.random): void {
  ensureDeck(s, 1, rng);
  const policy = s.deck.shift();
  if (!policy) return;
  s.records.push({
    presidentId: s.presidentId ?? '', chancellorId: null,
    votes: {}, result: 'chaos', enacted: policy, power: null,
  });
  pushFeed(s, { kind: 'chaos', policy });
  enactPolicy(s, policy, 'chaos', rng);
}

/** The President discards 1 of the 3 drawn tiles (face-down, never
 *  revealed) and passes the other 2 to the Chancellor. */
export function presidentDiscard(s: GameState, player: Player, index: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'presidentDiscard') return false;
  if (s.presidentId !== player.id || !player.alive) return false;
  if (index < 0 || index >= s.presidentHand.length) return false;
  const [discarded] = s.presidentHand.splice(index, 1);
  if (discarded) s.discardPile.push(discarded);
  s.chancellorHand = [...s.presidentHand];
  s.passedPolicies = [...s.presidentHand];
  s.presidentHand = [];
  s.vetoRefused = false;
  s.stage = 'chancellorDiscard';
  armClock(s);
  return true;
}

/** The Chancellor discards 1 of the 2 tiles and enacts the other. */
export function chancellorDiscard(s: GameState, player: Player, index: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'chancellorDiscard') return false;
  if (s.chancellorId !== player.id || !player.alive) return false;
  if (index < 0 || index >= s.chancellorHand.length) return false;
  const [discarded] = s.chancellorHand.splice(index, 1);
  if (discarded) s.discardPile.push(discarded);
  const enacted = s.chancellorHand[0];
  s.chancellorHand = [];
  if (!enacted) return false;
  enactPolicy(s, enacted, 'government');
  return true;
}

/** The Chancellor asks to veto the agenda (only after 5 Fascist
 *  Policies, one ask per session). The President answers in the veto
 *  stage. */
export function requestVeto(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'chancellorDiscard') return false;
  if (s.chancellorId !== player.id || !player.alive) return false;
  if (!vetoAvailable(s) || s.vetoRequested || s.vetoRefused) return false;
  s.vetoRequested = true;
  s.stage = 'veto';
  armClock(s);
  return true;
}

/** The President answers the veto ask. Agree: both tiles are
 *  discarded, the tracker advances (chaos if it fills the third
 *  space), presidency passes. Refuse: the Chancellor must enact one
 *  tile as normal. */
export function answerVeto(s: GameState, player: Player, agree: boolean, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'veto') return false;
  if (s.presidentId !== player.id || !player.alive) return false;
  if (!s.vetoRequested) return false;
  if (!agree) {
    s.vetoRequested = false;
    s.vetoRefused = true;
    s.stage = 'chancellorDiscard';
    armClock(s);
    return true;
  }
  for (const t of s.chancellorHand) s.discardPile.push(t);
  s.chancellorHand = [];
  s.passedPolicies = [];
  s.vetoRequested = false;
  const rec = s.records[s.records.length - 1];
  if (rec && rec.result === 'passed' && rec.enacted === null) rec.result = 'veto';
  pushFeed(s, { kind: 'veto', by: s.chancellorId ?? undefined });
  s.tracker += 1;
  if (s.tracker >= FAIL_LIMIT) {
    chaosEnact(s, rng);
    return true;
  }
  advancePresident(s);
  return true;
}

/** Enact a policy face-up: counts, tracker reset, win check, then the
 *  power (government Fascist enactments only) or the next round. */
function enactPolicy(s: GameState, policy: Policy, via: 'government' | 'chaos', rng: () => number = Math.random): void {
  if (policy === 'liberal') s.liberalEnacted += 1;
  else s.fascistEnacted += 1;
  s.tracker = 0;
  const rec = s.records[s.records.length - 1];
  if (rec && rec.enacted === null) rec.enacted = policy;
  pushFeed(s, {
    kind: 'policy', policy,
    by: via === 'government' ? (s.presidentId ?? undefined) : undefined,
    target: via === 'government' ? (s.chancellorId ?? undefined) : undefined,
  });
  if (s.liberalEnacted >= LIBERAL_TO_WIN) { endGame(s, 'liberal', 'liberal-policies'); return; }
  if (s.fascistEnacted >= FASCIST_TO_WIN) { endGame(s, 'fascist', 'fascist-policies'); return; }
  // The deck is topped up at session end (rulebook).
  ensureDeck(s, 3, rng);
  if (via === 'chaos') {
    // A chaos enactment grants no power and forgets term limits.
    s.lastPresidentId = null;
    s.lastChancellorId = null;
    advancePresident(s);
    return;
  }
  if (policy === 'fascist') {
    const power = powerFor(s.players.length, s.fascistEnacted);
    if (rec) rec.power = power;
    if (power) {
      s.pendingPower = power;
      s.stage = 'power';
      armClock(s);
      return;
    }
  }
  advancePresident(s);
}

/** Use the pending Presidential power. The sitting President (the one
 *  who enacted the Fascist Policy) must use it before the next round.
 *  Investigate shows a PARTY card (Hitler reads "fascist"); Special
 *  Election picks any other living player as next President; Policy
 *  Peek shows the top 3 tiles in order; Execution removes one other
 *  living player (Hitler → Liberal win at once, anyone else → no
 *  reveal). */
export function usePower(s: GameState, player: Player, power: Power, targetId?: string, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'power') return false;
  if (s.pendingPower !== power) return false;
  if (s.presidentId !== player.id || !player.alive) return false;
  const target = targetId ? byId(s, targetId) : undefined;
  if (power === 'investigate') {
    if (!target || !target.alive || target.id === player.id) return false;
    if (s.investigated.includes(target.id)) return false;
    const party: Party = target.role === 'liberal' ? 'liberal' : 'fascist';
    s.investigated.push(target.id);
    if (!s.investigations[player.id]) s.investigations[player.id] = {};
    s.investigations[player.id][target.id] = party;
    s.lastPower = { kind: power, byId: player.id, targetId: target.id, party, roundNo: s.roundNo };
    pushFeed(s, { kind: 'power', power, by: player.id, target: target.id });
  } else if (power === 'special') {
    if (!target || !target.alive || target.id === player.id) return false;
    s.lastPower = { kind: power, byId: player.id, targetId: target.id, roundNo: s.roundNo };
    pushFeed(s, { kind: 'power', power, by: player.id, target: target.id });
    s.specialReturnTo = player.id;
    s.presidentId = target.id;
    s.chancellorId = null;
    s.candidateId = null;
    s.pendingPower = null;
    s.roundNo += 1;
    s.stage = 'nominate';
    armClock(s);
    return true;
  } else if (power === 'peek') {
    ensureDeck(s, 3, rng);
    const policies = s.deck.slice(0, 3);
    s.lastPower = { kind: power, byId: player.id, targetId: null, policies: [...policies], roundNo: s.roundNo };
    pushFeed(s, { kind: 'power', power, by: player.id });
  } else if (power === 'execute') {
    if (!target || !target.alive || target.id === player.id) return false;
    target.alive = false;
    s.lastPower = { kind: power, byId: player.id, targetId: target.id, roundNo: s.roundNo };
    pushFeed(s, { kind: 'executed', by: player.id, target: target.id });
    if (target.role === 'hitler') {
      endGame(s, 'liberal', 'hitler-executed');
      return true;
    }
  } else {
    return false;
  }
  s.pendingPower = null;
  advancePresident(s);
  return true;
}

/** Mark one player as having cast the default ballot (used when they
 *  disconnect mid-vote: a disconnected player never holds the table). */
export function markVoted(s: GameState, playerId: string, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || s.stage !== 'vote' || !s.candidateId) return;
  const p = byId(s, playerId);
  if (!p || !p.alive || s.votes[playerId]) return;
  s.votes[playerId] = 'ja';
  if (alivePlayers(s).every(x => s.votes[x.id])) resolveVote(s, rng);
}

/** The phase timer's default for a forgotten action (the platform's
 *  rule: a forgotten action gets a sensible default, never a silent
 *  skip). Defaults are role-aware — the actor's own knowledge, the
 *  same a human in that seat would use. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  const score = suspicionScores(s);
  const leastSuspect = (ids: string[]): string | null => {
    let best: string | null = null;
    let bestScore = Infinity;
    for (const id of ids) {
      const v = (score.get(id) ?? 0) + rng() * 0.2;
      if (v < bestScore) { bestScore = v; best = id; }
    }
    return best;
  };
  const mostSuspect = (ids: string[]): string | null => {
    let best: string | null = null;
    let bestScore = -Infinity;
    for (const id of ids) {
      const v = (score.get(id) ?? 0) + rng() * 0.2;
      if (v > bestScore) { bestScore = v; best = id; }
    }
    return best;
  };
  switch (s.stage) {
    case 'nominate': {
      const pres = byId(s, s.presidentId);
      if (!pres) return;
      const pick = leastSuspect(eligibleChancellorIds(s));
      if (pick) nominate(s, pres, pick);
      return;
    }
    case 'vote': {
      for (const p of alivePlayers(s)) {
        if (!s.votes[p.id]) s.votes[p.id] = 'ja';
      }
      resolveVote(s, rng);
      return;
    }
    case 'presidentDiscard': {
      const pres = byId(s, s.presidentId);
      if (!pres) return;
      // A Liberal discards a Fascist tile when one is in the 3; a
      // Fascist discards a Liberal one. (The discard is secret, so
      // the default only ever helps its own team.)
      const want = pres.role === 'fascist' || pres.role === 'hitler' ? 'liberal' : 'fascist';
      let idx = s.presidentHand.findIndex(t => t === want);
      if (idx < 0) idx = 0;
      presidentDiscard(s, pres, idx);
      return;
    }
    case 'chancellorDiscard': {
      const chanc = byId(s, s.chancellorId);
      if (!chanc) return;
      // Enact Liberal when one is in the 2 (a Fascist Chancellor
      // enacts Fascist when one is in the 2).
      const want = chanc.role === 'liberal' ? 'liberal' : 'fascist';
      let idx = s.chancellorHand.findIndex(t => t !== want);
      if (idx < 0) idx = 0;
      chancellorDiscard(s, chanc, idx);
      return;
    }
    case 'veto': {
      // Default: refuse the veto — the Chancellor must enact.
      const pres = byId(s, s.presidentId);
      if (pres) answerVeto(s, pres, false, rng);
      return;
    }
    case 'power': {
      const pres = byId(s, s.presidentId);
      if (!pres || !s.pendingPower) return;
      if (s.pendingPower === 'investigate') {
        const cands = alivePlayers(s).filter(p => p.id !== pres.id && !s.investigated.includes(p.id)).map(p => p.id);
        const pick = mostSuspect(cands);
        if (pick) usePower(s, pres, 'investigate', pick, rng);
      } else if (s.pendingPower === 'special') {
        const next = nextLivingId(s, pres.id);
        if (next) usePower(s, pres, 'special', next, rng);
      } else if (s.pendingPower === 'peek') {
        usePower(s, pres, 'peek', undefined, rng);
      } else if (s.pendingPower === 'execute') {
        const cands = alivePlayers(s).filter(p => p.id !== pres.id).map(p => p.id);
        const pick = mostSuspect(cands);
        if (pick) usePower(s, pres, 'execute', pick, rng);
      }
      return;
    }
  }
}

/* ---------- state views ---------- */

/** Public state: NEVER contains roles, drawn/discarded tiles, the
 *  contents of the deck, investigation results, peek results, or
 *  ballots before the reveal. At results, roles are revealed for
 *  everyone (the endgame reveal). */
export function publicState(s: GameState) {
  const results = s.phase === 'results';
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    presidentId: s.presidentId, chancellorId: s.chancellorId, candidateId: s.candidateId,
    lastPresidentId: s.lastPresidentId, lastChancellorId: s.lastChancellorId,
    liberalEnacted: s.liberalEnacted, fascistEnacted: s.fascistEnacted,
    tracker: s.tracker,
    deckCount: s.deck.length, discardCount: s.discardPile.length,
    stage: s.stage, pendingPower: s.pendingPower,
    vetoRequested: s.vetoRequested, vetoAvailable: vetoAvailable(s),
    /** The veto ask is public (asked aloud); a refusal is too — the
     *  client hides the ask button for the rest of the session. */
    vetoRefused: s.vetoRefused,
    eligibleIds: s.stage === 'nominate' ? eligibleChancellorIds(s) : [],
    investigated: [...s.investigated],
    /** How many have voted — never who voted what while open. */
    votesCast: Object.keys(s.votes).length,
    /** Who has voted (participation only, never the choice). */
    votedIds: Object.keys(s.votes),
    records: s.records.map(r => ({
      presidentId: r.presidentId, chancellorId: r.chancellorId,
      votes: r.votes, result: r.result, enacted: r.enacted, power: r.power,
    })),
    feed: s.feed,
    winner: s.winner,
    winReason: s.winReason,
    /** The last power's public shell (kind + actor + target; the
     *  peek tiles and the investigation party are private). */
    lastPower: s.lastPower ? {
      kind: s.lastPower.kind, byId: s.lastPower.byId,
      targetId: s.lastPower.targetId, roundNo: s.lastPower.roundNo,
    } : null,
    roundNo: s.roundNo,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost, connected: p.connected,
      isBot: !!p.isBot, alive: p.alive,
      role: results ? p.role : null,
    })),
  };
}

/** Night knowledge: who `me` knows is Fascist, per the rulebook
 *  script. 5–6 players: Hitler and the ordinary Fascist know each
 *  other. 7–10 players: ordinary Fascists know each other and Hitler;
 *  Hitler knows nobody. Liberals know nobody. Includes `me` when
 *  Fascist (callers filter it out where they need to). */
export function knownFascistIds(s: GameState, me: Player): string[] {
  if (me.role === 'liberal' || !me.role) return [];
  const fascists = s.players.filter(p => p.role === 'fascist' || p.role === 'hitler');
  if (me.role === 'hitler' && s.players.length >= 7) return [me.id];
  return fascists.map(p => p.id);
}

export function privateState(s: GameState, me: Player) {
  const isPres = s.presidentId === me.id;
  const isChanc = s.chancellorId === me.id;
  const lastPower = s.lastPower;
  return {
    myRole: me.role,
    myParty: me.role === 'liberal' ? 'liberal' : 'fascist',
    isHitler: me.role === 'hitler',
    /** Fellow Fascists from the night script (never includes me in
     *  the list the UI shows — the engine keeps me in for the bots'
     *  set math, the client filters). */
    fellowFascists: knownFascistIds(s, me).filter(id => id !== me.id),
    /** Ordinary Fascists know Hitler's seat; Hitler (5–6p) knows the
     *  Fascist's seat through fellowFascists instead. */
    hitlerId: me.role === 'fascist'
      ? (s.players.find(p => p.role === 'hitler')?.id ?? null) : null,
    /** My own investigation notebook: target → party. */
    investigations: { ...(s.investigations[me.id] ?? {}) },
    /** The 3 tiles I drew (President, discard stage only). */
    presidentHand: s.stage === 'presidentDiscard' && isPres ? [...s.presidentHand] : [],
    /** The 2 tiles passed to me (Chancellor, enact/veto stage only). */
    chancellorHand: (s.stage === 'chancellorDiscard' || s.stage === 'veto') && isChanc
      ? [...s.chancellorHand] : [],
    /** The 2 tiles I passed (President, enact/veto stage only — my
     *  memory of the session, for the veto decision). */
    passedPolicies: (s.stage === 'chancellorDiscard' || s.stage === 'veto') && isPres
      ? [...s.passedPolicies] : [],
    /** The result of the power I just used (freshness: the round that
     *  just ended). Peek tiles and investigation parties live here
     *  and nowhere else. */
    lastPower: lastPower && lastPower.byId === me.id && lastPower.roundNo === s.roundNo - 1
      ? {
        kind: lastPower.kind, targetId: lastPower.targetId,
        party: lastPower.party ?? null, policies: lastPower.policies ?? null,
      } : null,
  };
}
