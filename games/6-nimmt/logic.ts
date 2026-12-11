// 6 Nimmt! — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/6-nimmt/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// 6 Nimmt! (Take 5 / Take 6!), Wolfgang Kramer, AMIGO 1994.
// Rules re-verified 2026-12-11 against the official AMIGO rulebook
// (PDF v2.10, 1994/2011) and cross-checked with Wikipedia,
// boardgamemate, boardgamearchive and officialgamerules — all agree.
// 2–10 players, 104 cards numbered 1–104, each bearing 1–7 bullheads
// (55: 7; multiples of 11: 5; multiples of 10: 3; numbers ending in 5:
// 2; everything else: 1). Each round: 10 cards dealt to each player,
// 4 cards start 4 rows. Every turn all players simultaneously play one
// card face down; cards are revealed and resolved lowest → highest.
// Rule 1 (ascending): a card only joins a row whose last card is lower.
// Rule 2 (smallest difference): among legal rows, the one whose last
// card is closest below. Rule 3 (full row): a row holds at most 5
// cards — the 6th card's player takes the 5 and their card starts a
// new row. Rule 4 (low card): a card lower than every row's last card
// cannot join any row — its player takes a row of their choice and
// their card starts that row. Taken cards go to the player's face-down
// bull pile and never return to the hand. At the end of a round the
// bullheads are counted; rounds repeat until someone reaches the target
// (default 66) — the fewest points wins, ties share the victory.
// The rulebook allows agreeing a different target, so the lobby offers
// 33/66/100. The Pro Variant (2–6 players, limited deck + draft) is
// NOT in v1.

export type Phase = 'lobby' | 'playing' | 'results';
/** choose: everyone picks a card at once. resolve: the engine places
 *  the revealed cards one by one, lowest first. chooseRow: one player
 *  whose card is too low must pick a row to take. */
export type Stage = 'choose' | 'resolve' | 'chooseRow';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const CARDS_PER_HAND = 10;
export const ROWS = 4;
export const ROW_MAX = 5;
export const DECK_SIZE = 104;
export const TARGET_POINTS_OPTIONS = [33, 66, 100] as const;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
  targetPoints: 33 | 66 | 100;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0, targetPoints: 66 };

/** Bullheads (penalty points) on a card: 55 → 7, doubles (11, 22, …)
 *  → 5, multiples of 10 → 3, numbers ending in 5 → 2, else 1. */
export function bullheads(n: number): number {
  if (n === 55) return 7;
  if (n % 11 === 0) return 5;
  if (n % 10 === 0) return 3;
  if (n % 5 === 0) return 2;
  return 1;
}

export const rowBullheads = (row: number[]): number =>
  row.reduce((sum, n) => sum + bullheads(n), 0);

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  /** Card numbers in hand, ascending. */
  hand: number[];
  /** Total penalty points (bullheads taken across all rounds). */
  points: number;
  /** Penalty points taken this round. */
  roundPoints: number;
  /** Cards in the face-down bull pile (counts are public, identities
   *  are not — the pile stays face down, per the rulebook). */
  takenCount: number;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface PlacementEvent {
  playerId: string;
  playerName: string;
  card: number;
  row: number;
  /** Cards the player had to take (empty on a plain placement). */
  took: number[];
  tookPoints: number;
}

export interface RoundRecord {
  round: number;
  /** Points each player gained this round, in seat order. */
  gained: { playerId: string; playerName: string; points: number }[];
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage | null;
  config: Config;
  players: Player[];
  /** Four rows of card numbers, in placement order. */
  rows: number[][];
  /** Cards picked this turn, playerId → card. SECRET while the stage
   *  is 'choose' (only "who picked" is public); revealed once the
   *  stage leaves 'choose'. */
  picked: Record<string, number>;
  /** The revealed cards of this turn, lowest first, with a pointer. */
  resolveQueue: { playerId: string; card: number }[];
  resolveIndex: number;
  /** The low card waiting for its owner to choose a row. */
  pendingLow: { playerId: string; card: number } | null;
  /** Placements of the turn being resolved (for the UI animation). */
  lastPlacements: PlacementEvent[];
  /** Whose row choice is owed (chooseRow stage). */
  turnId: string | null;
  /** Turn number inside the round (1..10). */
  turnNo: number;
  roundNo: number;
  rounds: RoundRecord[];
  winnerIds: string[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: null, config: { ...DEFAULT_CONFIG },
    players: [], rows: [[], [], [], []],
    picked: {}, resolveQueue: [], resolveIndex: 0, pendingLow: null,
    lastPlacements: [], turnId: null, turnNo: 0, roundNo: 0,
    rounds: [], winnerIds: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
/** Everyone at the table plays every turn (no eliminations). */
export const activePlayers = (s: GameState) => s.players.filter(p => p.connected);

/** Can the game start? 2–10 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** The row a card must join under Rules 1+2, or -1 when the card is
 *  lower than every row's last card (Rule 4). */
export function targetRow(rows: number[][], card: number): number {
  let best = -1;
  let bestDiff = Infinity;
  for (let i = 0; i < rows.length; i++) {
    const last = rows[i][rows[i].length - 1];
    if (last === undefined || last >= card) continue;
    const diff = card - last;
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return best;
}

/** The row with the fewest bullheads (the rulebook's hint for a low
 *  card). Ties keep the lowest index — callers that want variety pass
 *  an explicit choice. */
export function cheapestRow(rows: number[][]): number {
  let best = 0;
  let bestCost = Infinity;
  for (let i = 0; i < rows.length; i++) {
    const cost = rowBullheads(rows[i]);
    if (cost < bestCost) { bestCost = cost; best = i; }
  }
  return best;
}

function newRound(s: GameState, rng: () => number = Math.random): void {
  const deck = shuffle(Array.from({ length: DECK_SIZE }, (_, i) => i + 1), rng);
  for (const p of s.players) {
    p.hand = deck.splice(0, CARDS_PER_HAND).sort((a, b) => a - b);
    p.roundPoints = 0;
    p.takenCount = 0;
  }
  s.rows = [0, 1, 2, 3].map(() => [deck.splice(0, 1)[0]]);
  s.picked = {};
  s.resolveQueue = [];
  s.resolveIndex = 0;
  s.pendingLow = null;
  s.lastPlacements = [];
  s.turnId = null;
  s.turnNo = 1;
  s.roundNo += 1;
  s.stage = 'choose';
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  for (const p of s.players) {
    p.hand = [];
    p.points = 0;
    p.roundPoints = 0;
    p.takenCount = 0;
  }
  s.rounds = [];
  s.winnerIds = [];
  s.roundNo = 0;
  s.phase = 'playing';
  newRound(s, rng);
}

function endGame(s: GameState): void {
  const min = Math.min(...s.players.map(p => p.points));
  s.winnerIds = s.players.filter(p => p.points === min).map(p => p.id);
  s.phase = 'results';
  s.stage = null;
  s.turnId = null;
  s.turnEndsAt = null;
}

function recordRound(s: GameState): void {
  s.rounds.push({
    round: s.roundNo,
    gained: s.players.map(p => ({ playerId: p.id, playerName: p.name, points: p.roundPoints })),
  });
}

function endRound(s: GameState, rng: () => number): void {
  recordRound(s);
  if (s.players.some(p => p.points >= s.config.targetPoints)) { endGame(s); return; }
  newRound(s, rng);
}

/** All hands are empty — the round is over. */
function handsEmpty(s: GameState): boolean {
  return s.players.every(p => p.hand.length === 0);
}

/** Move the taken cards into the player's bull pile and score them. */
function takeRow(s: GameState, player: Player, rowIdx: number): number[] {
  const took = s.rows[rowIdx];
  const pts = rowBullheads(took);
  player.points += pts;
  player.roundPoints += pts;
  player.takenCount += took.length;
  s.rows[rowIdx] = [];
  return took;
}

function placeEvent(s: GameState, player: Player, card: number, row: number, took: number[]): void {
  s.lastPlacements.push({
    playerId: player.id, playerName: player.name, card, row,
    took: [...took], tookPoints: rowBullheads(took),
  });
}

/** Place one resolved card (Rules 1–3). Returns false when the card is
 *  too low and must wait for its owner to choose a row (Rule 4). */
function placeCard(s: GameState, player: Player, card: number): boolean {
  const row = targetRow(s.rows, card);
  if (row < 0) {
    s.pendingLow = { playerId: player.id, card };
    s.stage = 'chooseRow';
    s.turnId = player.id;
    armClock(s);
    return false;
  }
  let took: number[] = [];
  if (s.rows[row].length >= ROW_MAX) took = takeRow(s, player, row);
  s.rows[row].push(card);
  placeEvent(s, player, card, row, took);
  return true;
}

/** Begin the reveal: sort the picked cards lowest first. */
function beginResolve(s: GameState): void {
  s.resolveQueue = Object.entries(s.picked)
    .map(([playerId, card]) => ({ playerId, card }))
    .sort((a, b) => a.card - b.card);
  s.resolveIndex = 0;
  s.lastPlacements = [];
  s.picked = {};
  s.stage = 'resolve';
  s.turnId = null;
  s.turnEndsAt = null;
}

/** Advance the resolution by one card. Called by the host engine on a
 *  ~500ms ticker so the table visibly fills one card at a time. When
 *  the queue is exhausted the turn ends (new choose phase, or a new
 *  round / results when hands are empty). Returns false when there is
 *  nothing to do (wrong stage, or waiting on a row choice). */
export function resolveStep(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'resolve') return false;
  if (s.resolveIndex >= s.resolveQueue.length) return false;
  const { playerId, card } = s.resolveQueue[s.resolveIndex];
  const player = byId(s, playerId);
  if (!player) { s.resolveIndex += 1; return resolveStep(s, rng); }
  if (!placeCard(s, player, card)) return true; // waiting on chooseRow
  s.resolveIndex += 1;
  if (s.resolveIndex >= s.resolveQueue.length) endTurn(s, rng);
  return true;
}

function endTurn(s: GameState, rng: () => number): void {
  if (handsEmpty(s)) { endRound(s, rng); return; }
  s.turnNo += 1;
  s.stage = 'choose';
  s.turnId = null;
  // lastPlacements stays visible through the next choose phase so the
  // table shows what just happened; beginResolve clears it.
  armClock(s);
}

/* ---------- turn actions ---------- */

/** Play one card face down (simultaneous pick). When the last player
 *  has picked, the reveal begins at once. */
export function pickCard(s: GameState, player: Player, card: number, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'choose') return false;
  if (!player.connected || s.picked[player.id] !== undefined) return false;
  if (!player.hand.includes(card)) return false;
  player.hand = player.hand.filter(n => n !== card);
  s.picked[player.id] = card;
  if (activePlayers(s).every(p => s.picked[p.id] !== undefined)) {
    beginResolve(s);
  }
  return true;
}

/** Pick a random card from the hand (timeout / disconnect default). */
export function pickRandom(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (player.hand.length === 0) return false;
  const card = player.hand[Math.floor(rng() * player.hand.length)];
  return pickCard(s, player, card, rng);
}

/** The low card's owner takes a row of their choice (Rule 4); their
 *  card becomes the new first card of that row. */
export function chooseRow(s: GameState, player: Player, rowIdx: number, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'chooseRow') return false;
  if (!s.pendingLow || s.pendingLow.playerId !== player.id) return false;
  if (!Number.isInteger(rowIdx) || rowIdx < 0 || rowIdx >= ROWS) return false;
  const card = s.pendingLow.card;
  const took = takeRow(s, player, rowIdx);
  s.rows[rowIdx].push(card);
  placeEvent(s, player, card, rowIdx, took);
  s.pendingLow = null;
  s.resolveIndex += 1;
  s.stage = 'resolve';
  s.turnId = null;
  s.turnEndsAt = null;
  if (s.resolveIndex >= s.resolveQueue.length) endTurn(s, rng);
  return true;
}

/** Timer / disconnect defaults (never a silent skip, never a stuck
 *  table): a forgotten pick is a random card; a forgotten row choice
 *  takes the cheapest row (the rulebook's own hint). A resolve in
 *  progress advances one step. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  if (s.stage === 'choose') {
    for (const p of activePlayers(s)) {
      if (s.picked[p.id] === undefined) pickRandom(s, p, rng);
    }
    return;
  }
  if (s.stage === 'chooseRow') {
    const p = byId(s, s.turnId);
    if (p && s.pendingLow) chooseRow(s, p, cheapestRow(s.rows), rng);
    return;
  }
  if (s.stage === 'resolve') resolveStep(s, rng);
}

/* ---------- bots ---------- */

/** Bot names (Vietnamese first names — the UI badges them BOT). */
export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

/** Monotonic suffix so two bots added in the same millisecond (or with
 *  a seeded rng in tests) can never share an id. */
let botSeq = 0;

/** Add an engine-side bot to the lobby (host only). Returns the bot, or
 *  null when the room is full. Bots are always "connected" and count
 *  toward the minimum player count, so one human plus bots can start. */
export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, isBot: true,
    hand: [], points: 0, roundPoints: 0, takenCount: 0,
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

/* ---------- state views ---------- */

/** Public state: NEVER carries any player's hand, the cards picked
 *  this turn while the stage is 'choose', or the identities of the
 *  cards in a bull pile (only counts + points). Revealed cards are
 *  public — everyone saw them turn over. Row contents are public. */
export function publicState(s: GameState) {
  const revealed = s.stage !== 'choose';
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    rows: s.rows.map(r => [...r]),
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    turnNo: s.turnNo,
    roundNo: s.roundNo,
    /** Who has picked (choose) — never which card. Once revealed, the
     *  full queue with the current pointer, for the reveal strip. */
    pickedIds: Object.keys(s.picked),
    resolveQueue: revealed ? s.resolveQueue.map(q => ({ ...q, playerName: byId(s, q.playerId)?.name ?? '' })) : [],
    resolveIndex: s.resolveIndex,
    pendingLow: s.pendingLow ? { ...s.pendingLow, playerName: byId(s, s.pendingLow.playerId)?.name ?? '' } : null,
    lastPlacements: s.lastPlacements.map(e => ({ ...e, took: [...e.took] })),
    rounds: s.rounds.map(r => ({ round: r.round, gained: r.gained.map(g => ({ ...g })) })),
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    targetPoints: s.config.targetPoints,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length, points: p.points, roundPoints: p.roundPoints,
      takenCount: p.takenCount,
      hasPicked: s.picked[p.id] !== undefined,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    /** My own hand (card numbers, ascending) — nobody else's. */
    hand: [...me.hand],
    /** The card I picked this turn (face down until the reveal). */
    myPicked: s.picked[me.id] ?? null,
    /** I owe a row choice for my low card. */
    canChooseRow: s.stage === 'chooseRow' && s.turnId === me.id,
  };
}
