// Saboteur — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/saboteur/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED);
// the public MQTT/PeerJS transports use the browser host engine.
//
// Rules (AMIGO English rules v4.0 2025 — see saboteur-design.md):
// 3–10 players, 3 rounds, hidden roles (gold miners vs saboteurs, pool =
// players + 1 so a 3–4 player round can have no saboteur). Each turn a
// player plays 1 card (path / action / discard) then draws 1. Path cards
// must fit every neighbour, stay upright or rotated 180°, and connect
// back to the start card (dead-ends never extend the network). A face-down
// goal is revealed only when a PASSAGE card opens toward it on a path
// connected to the start — a dead-end stub toward a goal does NOT reveal
// it ("uninterrupted path", rulebook p.2; the saboteur-game/engine
// reference reveals on any connector, which the rulebook wording rules
// out). Gold goal found → miners win the round; deck + hands exhausted
// → saboteurs win (nobody scores when the round had no saboteur).
// Miners' gold (v4.0): one gold card per MINER, picked in turn
// counter-clockwise starting with the finder (or the first miner
// counter-clockwise from a saboteur finder). Saboteurs' gold: 1 sab → 4
// nuggets, 2–3 sab → 3 each, 4 sab → 2 each, drawn to exact value.
// Gold cards stay secret until the end of the game: only each player's
// own nugget total is ever shown to them; the table sees card counts.
export type Side = 'top' | 'right' | 'bottom' | 'left';
export type Tool = 'pick' | 'lamp' | 'cart';
export type Role = 'miner' | 'saboteur';
export type PathKind = 'passage' | 'deadend';
export type ActionKind = 'break' | 'repair' | 'map' | 'rockfall';

export interface PathCard { id: string; kind: 'path'; path: PathKind; edges: Side[] }
export interface ActionCard { id: string; kind: ActionKind; tool?: Tool; tools?: Tool[] }
export type Card = PathCard | ActionCard;
export interface GoldCard { id: string; value: 1 | 2 | 3 }
export type Phase = 'lobby' | 'playing' | 'goldPick' | 'roundEnd' | 'results';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;
export const ROUNDS = 3;
export const TURN_SECONDS_OPTIONS = [45, 60, 90] as const;

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }
export interface FeedEvent { ts: number; actorId: string; kind: string; targetId?: string; count?: number }
export interface Config { turnSeconds: 45 | 60 | 90 | 0 }
/** turnSeconds 0 = "Tự do": no turn clock, turnEndsAt stays null. */
export const DEFAULT_CONFIG: Config = { turnSeconds: 60 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  /** Engine-side bot seat (host adds bots in the lobby; bots are always
   *  connected, never host, and act through bots.ts decisions). */
  isBot?: boolean;
  role: Role | null;
  hand: Card[];
  /** Broken tools lying in front of this player (public). */
  broken: Tool[];
  /** Gold cards won (values secret — see publicState). */
  gold: GoldCard[];
  wins: number;
}

/** One cell of the mine. Start: fixed 4-way ladder. Goal: canonical
 *  edges + a 180° rotation applied at reveal. Tunnel: the path card +
 *  its 180° rotation. */
export interface PlacedCard {
  x: number; y: number;
  kind: 'start' | 'goal' | 'tunnel';
  card?: PathCard;
  rotated?: boolean;
  isGold?: boolean;
  faceDown?: boolean;
  goalEdges?: Side[];
}

export interface GoldPickState {
  /** Gold cards drawn for this round's miners (values secret). */
  cards: GoldCard[];
  /** Miner ids in pick order (counter-clockwise from the finder). */
  order: string[];
  idx: number;
  picked: Record<string, GoldCard>;
}

export interface LastRound {
  round: number;
  winner: 'miners' | 'saboteurs';
  roles: Record<string, Role>;
  /** Gold CARDS each player received this round (counts are public). */
  goldCounts: Record<string, number>;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  round: number;
  config: Config;
  players: Player[];
  deck: Card[];
  discard: Card[];
  board: Record<string, PlacedCard>;
  goldDeck: GoldCard[];
  turn: string | null;
  turnEndsAt: number | null;
  roundWinner: 'miners' | 'saboteurs' | null;
  goldPick: GoldPickState | null;
  pickEndsAt: number | null;
  lastRound: LastRound | null;
  winners: string[] | null;
  chat: ChatMsg[];
  feed: FeedEvent[];
  /** Map peeks: player id → goal key ("x,y") → what they saw. NEVER in
   *  publicState — only the peeker's own entries leave via privateState. */
  seenGoals: Record<string, Record<string, 'gold' | 'rock'>>;
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', round: 1, config: { ...DEFAULT_CONFIG },
    players: [], deck: [], discard: [], board: {}, goldDeck: [],
    turn: null, turnEndsAt: null, roundWinner: null, goldPick: null,
    pickEndsAt: null, lastRound: null, winners: null, chat: [], feed: [],
    seenGoals: {},
  };
}

export const keyOf = (x: number, y: number) => `${x},${y}`;
export const opp = (s: Side): Side => (s === 'top' ? 'bottom' : s === 'bottom' ? 'top' : s === 'left' ? 'right' : 'left');
export const rot180 = (edges: Side[]): Side[] => edges.map(opp);
const step = (x: number, y: number, s: Side): [number, number] =>
  s === 'top' ? [x, y + 1] : s === 'right' ? [x + 1, y] : s === 'bottom' ? [x, y - 1] : [x - 1, y];
const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];

/** Effective (rotation-applied) edges of a placed card. Face-down goals
 *  have no known edges — callers treat them specially. */
export function effEdges(c: PlacedCard): Side[] {
  if (c.kind === 'start') return [...SIDES];
  if (c.kind === 'goal') {
    if (c.faceDown) return [];
    const e = c.goalEdges ?? [];
    return c.rotated ? rot180(e) : [...e];
  }
  const e = c.card?.edges ?? [];
  return c.rotated ? rot180(e) : [...e];
}
export const effCardEdges = (card: PathCard, rotated: boolean): Side[] =>
  rotated ? rot180(card.edges) : [...card.edges];

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/* ---------- deck composition (rulebook counts) ---------- */

/** The 40 tunnel cards: 31 passage + 9 dead-end (see design note). */
export function buildPathCards(): PathCard[] {
  const cards: PathCard[] = [];
  const add = (path: PathKind, edges: Side[], n: number) => {
    for (let i = 0; i < n; i++) cards.push({ id: `path-${path}-${edges.join('')}-${i}`, kind: 'path', path, edges: [...edges] });
  };
  add('passage', ['right', 'left'], 3);
  add('passage', ['top', 'bottom'], 4);
  add('passage', ['top', 'left'], 4);
  add('passage', ['top', 'right'], 5);
  add('passage', ['top', 'right', 'left'], 5);
  add('passage', ['top', 'right', 'bottom'], 5);
  add('passage', ['top', 'right', 'bottom', 'left'], 5);
  add('deadend', ['top'], 1);
  add('deadend', ['right'], 1);
  add('deadend', ['top', 'right'], 1);
  add('deadend', ['top', 'bottom'], 1);
  add('deadend', ['top', 'left'], 1);
  add('deadend', ['right', 'left'], 1);
  add('deadend', ['top', 'right', 'bottom'], 1);
  add('deadend', ['top', 'right', 'left'], 1);
  add('deadend', ['top', 'right', 'bottom', 'left'], 1);
  return cards;
}

/** The 27 action cards: 9 break, 9 repair, 6 map, 3 rockfall. */
export function buildActionCards(): ActionCard[] {
  const cards: ActionCard[] = [];
  const tools: Tool[] = ['pick', 'lamp', 'cart'];
  for (const t of tools) for (let i = 0; i < 3; i++) cards.push({ id: `break-${t}-${i}`, kind: 'break', tool: t });
  for (const t of tools) for (let i = 0; i < 2; i++) cards.push({ id: `repair-${t}-${i}`, kind: 'repair', tool: t, tools: [t] });
  const pairs: [Tool, Tool][] = [['pick', 'lamp'], ['pick', 'cart'], ['lamp', 'cart']];
  for (const [a, b] of pairs) cards.push({ id: `repair-${a}-${b}`, kind: 'repair', tools: [a, b] });
  for (let i = 0; i < 6; i++) cards.push({ id: `map-${i}`, kind: 'map' });
  for (let i = 0; i < 3; i++) cards.push({ id: `rockfall-${i}`, kind: 'rockfall' });
  return cards;
}

export function buildPlayDeck(): Card[] {
  return [...buildPathCards(), ...buildActionCards()];
}

/** The 28 gold cards: 16×1, 8×2, 4×3 nuggets. */
export function buildGoldDeck(): GoldCard[] {
  const cards: GoldCard[] = [];
  for (let i = 0; i < 16; i++) cards.push({ id: `gold1-${i}`, value: 1 });
  for (let i = 0; i < 8; i++) cards.push({ id: `gold2-${i}`, value: 2 });
  for (let i = 0; i < 4; i++) cards.push({ id: `gold3-${i}`, value: 3 });
  return cards;
}

/** Role pool for a player count (rulebook table; pool = players + 1,
 *  one card stays undealt). */
export function rolePool(nPlayers: number): { saboteurs: number; miners: number } {
  const table: Record<number, [number, number]> = {
    3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5],
    8: [3, 6], 9: [3, 7], 10: [4, 7],
  };
  const [saboteurs, miners] = table[nPlayers] ?? [1, 3];
  return { saboteurs, miners };
}

/** Starting hand size (rulebook table). */
export function handSize(nPlayers: number): number {
  return nPlayers <= 5 ? 6 : nPlayers <= 7 ? 5 : 4;
}

export const nuggets = (p: Player): number => p.gold.reduce((a, c) => a + c.value, 0);

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);

/* ---------- bots (lobby seats; brains in bots.ts) ---------- */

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
    role: null, hand: [], broken: [], gold: [], wins: 0,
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

function feed(s: GameState, actorId: string, kind: string, targetId?: string, count?: number): void {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count });
  // The state keeps 128 entries so the bot behavior ledger (bots.ts) can
  // rebuild a whole round after a host migration; publicState still
  // ships only the newest 20, so guest payloads are unchanged. A round
  // has at most ~80 feed events (67 cards + goal/round events).
  if (s.feed.length > 128) s.feed = s.feed.slice(-128);
}

/* ---------- setup ---------- */

/** Goal positions: middle goal opposite the start, 7 card-widths away;
 *  the other two one card-length above / below it. */
export const START_POS: [number, number] = [0, 0];
export const GOAL_POSITIONS: [number, number][] = [[8, 2], [8, 0], [8, -2]];

export function startRound(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  const pool = rolePool(n);
  const roles = shuffle<Role>(
    [...Array<Role>(pool.saboteurs).fill('saboteur'), ...Array<Role>(pool.miners).fill('miner')], rng);
  // One role card stays undealt — a 3–4 player round can have no saboteur.
  s.players.forEach((p, i) => { p.role = roles[i]; p.hand = []; p.broken = []; });
  s.deck = shuffle(buildPlayDeck(), rng);
  const hs = handSize(n);
  for (let i = 0; i < hs; i++) {
    for (const p of s.players) { const c = s.deck.pop(); if (c) p.hand.push(c); }
  }
  // Fresh mine: start + 3 shuffled goals (1 gold, 2 rock).
  const goals = shuffle<{ isGold: boolean; edges: Side[] }>([
    { isGold: true, edges: [...SIDES] },
    { isGold: false, edges: ['top', 'right'] },
    { isGold: false, edges: ['top', 'left'] },
  ], rng);
  s.board = { [keyOf(0, 0)]: { x: 0, y: 0, kind: 'start' } };
  GOAL_POSITIONS.forEach(([gx, gy], i) => {
    s.board[keyOf(gx, gy)] = {
      x: gx, y: gy, kind: 'goal', isGold: goals[i].isGold,
      faceDown: true, goalEdges: [...goals[i].edges], rotated: false,
    };
  });
  s.discard = [];
  s.roundWinner = null;
  s.goldPick = null;
  s.pickEndsAt = null;
  s.turn = s.players[Math.floor(rng() * s.players.length)]?.id ?? null;
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1000 : null;
  s.phase = 'playing';
  feed(s, '', 'round-start', undefined, s.round);
}

/** Start a whole new game (round 1, gold deck shuffled once for the
 *  whole game, nugget totals reset). */
export function startGame(s: GameState, rng: () => number = Math.random): void {
  s.goldDeck = shuffle(buildGoldDeck(), rng);
  s.round = 1;
  s.lastRound = null;
  s.winners = null;
  for (const p of s.players) p.gold = [];
  feed(s, '', 'start');
  startRound(s, rng);
}

/* ---------- board: availability + fit ---------- */

/** Projected board cell (what publicState sends — face-down goals hide
 *  their edges). The board-only helpers below run on this shape so the
 *  client can highlight legal cells from the public board alone. */
export interface BoardCell {
  x: number; y: number;
  kind: 'start' | 'goal' | 'tunnel';
  faceDown?: boolean; isGold?: boolean; edges?: Side[]; path?: PathKind;
}

function cellEdges(c: BoardCell): Side[] {
  if (c.kind === 'start') return [...SIDES];
  if (c.kind === 'goal') return c.faceDown ? [] : [...(c.edges ?? [])];
  return [...(c.edges ?? [])];
}

/** Empty cells reachable from the start through connected tunnel edges.
 *  Dead-ends never extend the network; face-down goals are opaque (no
 *  routing through an unrevealed card). */
export function availableCellsOnBoard(cells: BoardCell[]): { x: number; y: number }[] {
  const byKey = new Map(cells.map(c => [keyOf(c.x, c.y), c]));
  const visited = new Set<string>();
  const avail: { x: number; y: number }[] = [];
  const walk = (x: number, y: number): void => {
    const k = keyOf(x, y);
    if (visited.has(k)) return;
    visited.add(k);
    const cell = byKey.get(k);
    if (!cell) { avail.push({ x, y }); return; }
    if (cell.kind === 'goal' && cell.faceDown) return;
    if (cell.kind === 'tunnel' && cell.path === 'deadend') return;
    for (const e of cellEdges(cell)) {
      const [nx, ny] = step(x, y, e);
      const nk = keyOf(nx, ny);
      const ncell = byKey.get(nk);
      if (!ncell) {
        if (!visited.has(nk)) { visited.add(nk); avail.push({ x: nx, y: ny }); }
      } else if (cellEdges(ncell).includes(opp(e))) {
        walk(nx, ny);
      }
    }
  };
  walk(START_POS[0], START_POS[1]);
  return avail;
}

/** Can this path card (in this rotation) be placed at (x, y)? Empty
 *  cell, reachable from the start, and every neighbouring edge matches
 *  (face-down goals accept any edge — their backs are unknown). */
export function canPlaceOnBoard(cells: BoardCell[], card: PathCard, x: number, y: number, rotated: boolean): boolean {
  const byKey = new Map(cells.map(c => [keyOf(c.x, c.y), c]));
  if (byKey.has(keyOf(x, y))) return false;
  if (!availableCellsOnBoard(cells).some(c => c.x === x && c.y === y)) return false;
  const edges = effCardEdges(card, rotated);
  for (const side of SIDES) {
    const [nx, ny] = step(x, y, side);
    const n = byKey.get(keyOf(nx, ny));
    if (!n) continue;
    if (n.kind === 'goal' && n.faceDown) continue;
    const mine = edges.includes(side);
    const theirs = cellEdges(n).includes(opp(side));
    if (mine !== theirs) return false;
  }
  return true;
}

/** All cells where this hand card could legally go (client highlight). */
export function legalCellsOnBoard(cells: BoardCell[], card: PathCard, rotated: boolean): { x: number; y: number }[] {
  return availableCellsOnBoard(cells).filter(c => canPlaceOnBoard(cells, card, c.x, c.y, rotated));
}

/** Engine-side wrappers over the full state (same answers, via the
 *  public board projection). */
export function availableCells(s: GameState): { x: number; y: number }[] {
  return availableCellsOnBoard(publicBoard(s));
}

export function canPlaceAt(s: GameState, card: PathCard, x: number, y: number, rotated: boolean): boolean {
  return canPlaceOnBoard(publicBoard(s), card, x, y, rotated);
}

export function legalCellsForCard(s: GameState, card: PathCard, rotated: boolean): { x: number; y: number }[] {
  return legalCellsOnBoard(publicBoard(s), card, rotated);
}

/* ---------- turns ---------- */

function drawUp(s: GameState, p: Player): void {
  const c = s.deck.pop();
  if (c) p.hand.push(c);
}

/** Next player in seat order who still holds cards (players with empty
 *  hands are skipped while the deck is out). */
function nextTurnPlayer(s: GameState): Player | undefined {
  const n = s.players.length;
  if (!n) return undefined;
  const cur = s.players.findIndex(p => p.id === s.turn);
  for (let i = 1; i <= n; i++) {
    const p = s.players[(cur + i) % n];
    if (p.hand.length > 0) return p;
  }
  return undefined;
}

function armTurn(s: GameState): void {
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1000 : null;
}

/** After a play: draw, then either end the round (deck out and every
 *  hand empty — saboteurs win) or pass the turn on. */
function afterPlay(s: GameState, player: Player, rng: () => number): void {
  drawUp(s, player);
  if (s.deck.length === 0 && s.players.every(p => p.hand.length === 0)) {
    endRoundSaboteurs(s, rng);
    return;
  }
  const next = nextTurnPlayer(s);
  if (!next) { endRoundSaboteurs(s, rng); return; }
  s.turn = next.id;
  armTurn(s);
}

export function canPlayPath(s: GameState, player: Player): boolean {
  return s.phase === 'playing' && s.turn === player.id && player.broken.length === 0;
}

/** Place a path card. Returns false unless the move is legal. Revealing
 *  the gold goal ends the round at once (no draw for the finder). */
export function playPath(
  s: GameState, player: Player, cardId: string, x: number, y: number, rotated: boolean,
  rng: () => number = Math.random,
): boolean {
  if (!canPlayPath(s, player)) return false;
  const idx = player.hand.findIndex(c => c.id === cardId && c.kind === 'path');
  if (idx < 0) return false;
  const card = player.hand[idx] as PathCard;
  if (!canPlaceAt(s, card, x, y, rotated)) return false;
  player.hand.splice(idx, 1);
  s.board[keyOf(x, y)] = { x, y, kind: 'tunnel', card, rotated };
  // The cell key is public (the card lies face-up on the board); the bot
  // ledger needs it to score placements retrospectively (bots.ts).
  feed(s, player.id, 'place-path', keyOf(x, y));
  // Goal reveal: only a PASSAGE card opens an uninterrupted path to a
  // goal; a dead-end stub toward a goal reveals nothing.
  let goldFound = false;
  if (card.path === 'passage') {
    const edges = effCardEdges(card, rotated);
    for (const side of SIDES) {
      if (!edges.includes(side)) continue;
      const [gx, gy] = step(x, y, side);
      const g = s.board[keyOf(gx, gy)];
      if (!g || g.kind !== 'goal' || !g.faceDown) continue;
      g.faceDown = false;
      // Rotate 180° if needed so the goal's paths line up with the side
      // just connected (a rock goal's two edges cover every side once).
      if (!effEdges(g).includes(opp(side))) g.rotated = true;
      feed(s, player.id, g.isGold ? 'goal-gold' : 'goal-rock', keyOf(gx, gy));
      if (g.isGold) goldFound = true;
    }
  }
  if (goldFound) { endRoundMiners(s, player, rng); return true; }
  afterPlay(s, player, rng);
  return true;
}

/** Play an action card. `target` depends on the kind:
 *  break/repair → { playerId, tool? }; map → { goalKey };
 *  rockfall → { x, y }. Returns false unless the move is legal. */
export function playAction(
  s: GameState, player: Player, cardId: string,
  target: { playerId?: string; tool?: Tool; goalKey?: string; x?: number; y?: number },
  rng: () => number = Math.random,
): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id) return false;
  const idx = player.hand.findIndex(c => c.id === cardId && c.kind !== 'path');
  if (idx < 0) return false;
  const card = player.hand[idx] as ActionCard;
  const ok = applyAction(s, player, card, target);
  if (!ok) return false;
  player.hand.splice(idx, 1);
  s.discard.push(card);
  afterPlay(s, player, rng);
  return true;
}

function applyAction(s: GameState, player: Player, card: ActionCard, target: { playerId?: string; tool?: Tool; goalKey?: string; x?: number; y?: number }): boolean {
  if (card.kind === 'break') {
    const victim = byId(s, target.playerId);
    if (!victim || !card.tool) return false;
    // Rule: a break card hits ANOTHER player's tool — never your own
    // (only repair may target yourself).
    if (victim.id === player.id) return false;
    if (victim.broken.includes(card.tool)) return false;
    victim.broken.push(card.tool);
    feed(s, player.id, 'break', victim.id);
    return true;
  }
  if (card.kind === 'repair') {
    const victim = byId(s, target.playerId);
    if (!victim || !card.tools?.length) return false;
    const brokenHere = card.tools.filter(t => victim.broken.includes(t));
    if (brokenHere.length === 0) return false;
    // A double repair fixes ONE tool: the caller names it when both are
    // broken; with only one broken it is fixed automatically.
    let fix: Tool;
    if (brokenHere.length === 1) fix = brokenHere[0];
    else if (target.tool && brokenHere.includes(target.tool)) fix = target.tool;
    else return false;
    victim.broken = victim.broken.filter(t => t !== fix);
    feed(s, player.id, 'repair', victim.id);
    return true;
  }
  if (card.kind === 'map') {
    const gk = target.goalKey;
    if (!gk) return false;
    const g = s.board[gk];
    if (!g || g.kind !== 'goal' || !g.faceDown) return false;
    const seen = (s.seenGoals[player.id] ??= {});
    seen[gk] = g.isGold ? 'gold' : 'rock';
    feed(s, player.id, 'map', gk);
    return true;
  }
  if (card.kind === 'rockfall') {
    if (target.x === undefined || target.y === undefined) return false;
    const cell = s.board[keyOf(target.x, target.y)];
    if (!cell || cell.kind !== 'tunnel') return false;
    delete s.board[keyOf(target.x, target.y)];
    if (cell.card) s.discard.push(cell.card);
    feed(s, player.id, 'rockfall', keyOf(target.x, target.y));
    return true;
  }
  return false;
}

/** Pass by discarding one card face-down. Returns false unless legal. */
export function discardCard(s: GameState, player: Player, cardId: string, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id) return false;
  const idx = player.hand.findIndex(c => c.id === cardId);
  if (idx < 0) return false;
  const [card] = player.hand.splice(idx, 1);
  s.discard.push(card);
  feed(s, player.id, 'discard');
  afterPlay(s, player, rng);
  return true;
}

/** Timeout default: the current player discards a random card (a pass —
 *  never an automatic path play, which could sabotage their own team).
 *  An empty hand just skips the turn. */
export function autoDiscard(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing') return;
  const p = byId(s, s.turn);
  if (!p) return;
  if (p.hand.length === 0) {
    const next = nextTurnPlayer(s);
    if (!next) { endRoundSaboteurs(s, rng); return; }
    s.turn = next.id;
    armTurn(s);
    return;
  }
  const card = p.hand[Math.floor(rng() * p.hand.length)];
  discardCard(s, p, card.id, rng);
}

/* ---------- gold ---------- */

/** Draw gold cards from the top of the gold deck totalling exactly
 *  `value` nuggets when possible (scan top-down, take a card only if it
 *  fits without overshooting); if the deck cannot make the exact total,
 *  top-draw until the total reaches it or the deck runs out. Never
 *  invents cards. */
export function drawGoldToValue(deck: GoldCard[], value: number): GoldCard[] {
  const taken: GoldCard[] = [];
  let total = 0;
  for (let i = 0; i < deck.length && total < value; i++) {
    if (total + deck[i].value <= value) {
      taken.push(deck[i]);
      total += deck[i].value;
      deck.splice(i, 1);
      i--;
    }
  }
  while (total < value && deck.length > 0) {
    const c = deck.shift()!;
    taken.push(c);
    total += c.value;
  }
  return taken;
}

/** Saboteur payout chart (rulebook): 1 sab → 4, 2–3 sab → 3 each,
 *  4 sab → 2 each. */
export function saboteurPayout(nSaboteurs: number): number {
  return nSaboteurs === 1 ? 4 : nSaboteurs === 4 ? 2 : nSaboteurs >= 2 ? 3 : 0;
}

function recordRound(s: GameState, winner: 'miners' | 'saboteurs', goldCounts: Record<string, number>): void {
  s.roundWinner = winner;
  s.lastRound = {
    round: s.round,
    winner,
    roles: Object.fromEntries(s.players.map(p => [p.id, p.role ?? 'miner'])) as Record<string, Role>,
    goldCounts,
  };
  s.phase = 'roundEnd';
  s.turn = null;
  s.turnEndsAt = null;
  feed(s, '', 'round-end', undefined, s.round);
}

/** The gold goal was found: miners win. Draw one gold card per miner
 *  and open the pick phase (counter-clockwise from the finder; a
 *  saboteur finder hands first pick to the first miner counter-clockwise
 *  from them). */
export function endRoundMiners(s: GameState, finder: Player, rng: () => number = Math.random): void {
  const miners = s.players.filter(p => p.role === 'miner');
  const n = Math.min(miners.length, s.goldDeck.length);
  const cards = s.goldDeck.splice(0, n);
  // Pick order: miners in seat order, starting at the finder, walking
  // counter-clockwise (descending seat index, wrapping).
  const order: string[] = [];
  const seats = s.players.map(p => p.id);
  let start = seats.indexOf(finder.id);
  if (finder.role !== 'miner') {
    // First miner counter-clockwise from the saboteur finder.
    for (let i = 1; i <= seats.length; i++) {
      const cand = s.players[(start - i + seats.length * 2) % seats.length];
      if (cand.role === 'miner') { start = seats.indexOf(cand.id); break; }
    }
  }
  for (let i = 0; i < seats.length; i++) {
    const cand = s.players[(start - i + seats.length * 100) % seats.length];
    if (cand.role === 'miner') order.push(cand.id);
  }
  s.goldPick = { cards, order, idx: 0, picked: {} };
  s.roundWinner = 'miners';
  s.phase = 'goldPick';
  s.turn = null;
  s.turnEndsAt = null;
  s.pickEndsAt = s.config.turnSeconds > 0 ? Date.now() + 30000 : null;
  feed(s, finder.id, 'gold-found');
}

/** The current gold picker (null outside the pick phase). */
export function goldPickCurrent(s: GameState): Player | undefined {
  if (!s.goldPick) return undefined;
  return byId(s, s.goldPick.order[s.goldPick.idx]);
}

/** One miner picks one of the remaining gold cards. Returns false
 *  unless it is that player's pick. Finishing the order closes the
 *  round. */
export function pickGold(s: GameState, player: Player, cardId: string, rng: () => number = Math.random): boolean {
  if (s.phase !== 'goldPick' || !s.goldPick) return false;
  if (goldPickCurrent(s)?.id !== player.id) return false;
  const idx = s.goldPick.cards.findIndex(c => c.id === cardId);
  if (idx < 0) return false;
  const [card] = s.goldPick.cards.splice(idx, 1);
  s.goldPick.picked[player.id] = card;
  player.gold.push(card);
  feed(s, player.id, 'gold-pick');
  advanceGoldPick(s, rng);
  return true;
}

function advanceGoldPick(s: GameState, rng: () => number): void {
  if (!s.goldPick) return;
  s.goldPick.idx++;
  // Miners past the end of the drawn cards get nothing (gold deck ran
  // out) — their pick is simply skipped.
  while (s.goldPick.idx < s.goldPick.order.length && s.goldPick.cards.length === 0) {
    s.goldPick.idx++;
  }
  if (s.goldPick.idx >= s.goldPick.order.length) {
    const counts: Record<string, number> = {};
    for (const [id, card] of Object.entries(s.goldPick.picked)) counts[id] = card ? 1 : 0;
    s.goldPick = null;
    s.pickEndsAt = null;
    recordRound(s, 'miners', counts);
    return;
  }
  s.pickEndsAt = s.config.turnSeconds > 0 ? Date.now() + 30000 : null;
}

/** Timeout / disconnect default for the gold pick: a random remaining
 *  card for the current picker. */
export function autoPickGold(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'goldPick' || !s.goldPick) return;
  const p = goldPickCurrent(s);
  if (!p) { advanceGoldPick(s, rng); return; }
  if (s.goldPick.cards.length === 0) { advanceGoldPick(s, rng); return; }
  const card = s.goldPick.cards[Math.floor(rng() * s.goldPick.cards.length)];
  pickGold(s, p, card.id, rng);
}

/** The treasure was never reached: saboteurs share the gold (or nobody
 *  scores when the round had no saboteur). */
export function endRoundSaboteurs(s: GameState, rng: () => number = Math.random): void {
  const sabs = s.players.filter(p => p.role === 'saboteur');
  const per = saboteurPayout(sabs.length);
  const counts: Record<string, number> = {};
  for (const p of sabs) {
    const got = drawGoldToValue(s.goldDeck, per);
    p.gold.push(...got);
    counts[p.id] = got.length;
  }
  recordRound(s, 'saboteurs', counts);
}

/** Advance from the round-end screen: deal the next round, or — after
 *  round 3 — finish the game. Returns false unless the state was
 *  actually waiting at a round end. */
export function advanceAfterRoundEnd(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'roundEnd') return false;
  if (s.round >= ROUNDS) { finishGame(s); return true; }
  s.round++;
  startRound(s, rng);
  return true;
}

function finishGame(s: GameState): void {
  const top = Math.max(...s.players.map(p => nuggets(p)));
  s.winners = s.players.filter(p => nuggets(p) === top).map(p => p.id);
  for (const id of s.winners) {
    const w = byId(s, id);
    if (w) w.wins++;
  }
  s.phase = 'results';
  s.pickEndsAt = null;
  feed(s, s.winners[0] ?? '', 'win');
}

/* ---------- state views ---------- */

/** Public board projection — face-down goals hide which one is gold and
 *  their edges (the back of the card shows nothing). */
function publicBoard(s: GameState) {
  return Object.values(s.board).map(c => {
    if (c.kind === 'goal') {
      return c.faceDown
        ? { x: c.x, y: c.y, kind: 'goal' as const, faceDown: true }
        : { x: c.x, y: c.y, kind: 'goal' as const, faceDown: false, isGold: c.isGold, edges: effEdges(c) };
    }
    if (c.kind === 'start') return { x: c.x, y: c.y, kind: 'start' as const };
    return { x: c.x, y: c.y, kind: 'tunnel' as const, path: c.card!.path, edges: effEdges(c) };
  });
}

export function publicState(s: GameState) {
  const revealRoles = s.phase === 'roundEnd' || s.phase === 'results';
  return {
    roomCode: s.roomCode, phase: s.phase, round: s.round, config: s.config,
    turn: s.turn, turnEndsAt: s.turnEndsAt,
    deckCount: s.deck.length, discardCount: s.discard.length,
    goldDeckCount: s.goldDeck.length,
    board: publicBoard(s),
    roundWinner: s.roundWinner,
    goldPick: s.goldPick
      ? { pickerId: s.goldPick.order[s.goldPick.idx] ?? null, remaining: s.goldPick.cards.length, order: [...s.goldPick.order], pickedCount: Object.keys(s.goldPick.picked).length }
      : null,
    pickEndsAt: s.pickEndsAt,
    lastRound: s.lastRound,
    winners: s.winners,
    feed: s.feed.slice(-20),
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost, connected: p.connected,
      isBot: !!p.isBot,
      role: revealRoles ? p.role : null,
      handCount: p.hand.length,
      broken: [...p.broken],
      goldCount: p.gold.length,
      // Nugget totals stay secret until the final results — at round end
      // only the role is revealed (gold cards are counted, not valued).
      nuggets: s.phase === 'results' ? nuggets(p) : null,
      wins: p.wins,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    myHand: me.hand,
    myRole: me.role,
    myGold: me.gold,
    myNuggets: nuggets(me),
    mySeenGoals: { ...(s.seenGoals[me.id] ?? {}) },
    // Face-down pick (design screen 9 + official rules): the current
    // picker sees only the remaining cards' ids — never their values.
    // Values stay secret until the final results; picking is by id.
    goldPickCards: s.phase === 'goldPick' && goldPickCurrent(s)?.id === me.id
      ? (s.goldPick?.cards ?? []).map(c => ({ id: c.id }))
      : null,
  };
}
