// For Sale — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/for-sale/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// For Sale (Stefan Dorra, 1997). Rules re-verified 2026-12-15 against
// the official IELLO rulebook EN V2 (2020) PDF and cross-checked with
// the Eagle-Gryphon rules, BoardGameArena and BoardGameGeek. The IELLO
// edition is implemented exactly: 3–6 players; 30 house cards numbered
// 1–30; 30 check cards (two each of $2,000–$15,000 plus two void $0);
// $1,000 bills counted in units (a $13,000 check = 13). Setup: at 4
// players only, remove the top 2 houses + 2 checks unseen; bills each
// 3p→28, 4p→21, 5p→16, 6p→14; first player random. (The Eagle-Gryphon
// coin edition — 18k/14k, removing 6+6 at 3p — is a different edition
// and is NOT used; the IELLO "not enough for everyone" variant is not
// in v1 either.)
//
// Phase 1 (buying): reveal as many houses as players. Clockwise, each
// player still in bids (strictly above the current high bid; the first
// bid may be any amount ≥ 1) or passes. Passing takes the lowest house
// still on the table and half your bid back, rounded DOWN; the rest
// leaves the game. Passing with no bid is free. No bills ⇒ must pass.
// The last player remaining pays their full bid, takes the last
// (highest) house and starts the next round. Unspent bills are kept.
// Phase 2 (selling): reveal as many checks as players; everyone picks
// one house secretly; simultaneous reveal — highest house takes the
// highest check, and so on down. Houses are unique, so no selling tie
// is possible. Sold houses leave the game, checks stay face down.
// End: total = checks + unspent bills; richest wins; tie ⇒ most
// unspent bills; still tied ⇒ shared victory.

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'buy' | 'sell' | 'sellReveal';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;

/** Bills each player starts with, by player count (IELLO setup). */
export const billsFor = (n: number): number => ({ 3: 28, 4: 21, 5: 16, 6: 14 } as Record<number, number>)[n] ?? 14;
/** Cards removed unseen from each deck at setup (4 players only). */
export const removedFor = (n: number): number => (n === 4 ? 2 : 0);
/** Rounds in each phase: houses in play ÷ players. */
export const roundsFor = (n: number): number => (30 - removedFor(n)) / n;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 60 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  /** Uncommitted bills in hand (private). The current bid is separate. */
  money: number;
  /** Houses owned, unsold (private). */
  houses: number[];
  /** Checks won so far (private until results). */
  checks: number[];
  /** Current bid this buying round (public — bills on the table). */
  bid: number;
  /** Passed out of the current buying round. */
  passed: boolean;
  /** House picked for the current selling round (secret until reveal). */
  picked: number | null;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type ActionKind = 'bid' | 'pass' | 'winHouse' | 'sellReveal';
export interface LastAction {
  kind: ActionKind;
  playerId: string;
  playerName: string;
  /** Bid amount (bid) / amount paid (winHouse). */
  amount?: number;
  /** House taken (pass / winHouse). */
  house?: number;
  /** Bills taken back when passing. */
  refund?: number;
  turnNo: number;
}

export interface BuyRecord { playerId: string; playerName: string; house: number; paid: number }
export interface SellRecord { playerId: string; playerName: string; house: number; check: number }
export interface RoundRecord {
  kind: 'buy' | 'sell';
  round: number;
  buys?: BuyRecord[];
  sells?: SellRecord[];
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage;
  config: Config;
  players: Player[];
  houseDeck: number[];
  checkDeck: number[];
  /** Houses face up on the table (buying), ascending. */
  tableHouses: number[];
  /** Checks face up on the table (selling), descending. */
  tableChecks: number[];
  /** Round within the current phase, 1-based. */
  roundNo: number;
  /** Who starts the current buying round. */
  starterId: string | null;
  turnId: string | null;
  turnNo: number;
  /** Current high bid this buying round (0 = nobody has bid). */
  highBid: number;
  highBidderId: string | null;
  /** Buys made in the current buying round, in order. */
  roundBuys: BuyRecord[];
  /** The selling reveal being shown (stage 'sellReveal'). */
  lastReveal: SellRecord[];
  winnerIds: string[];
  lastAction: LastAction | null;
  rounds: RoundRecord[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: 'buy', config: { ...DEFAULT_CONFIG },
    players: [], houseDeck: [], checkDeck: [], tableHouses: [], tableChecks: [],
    roundNo: 0, starterId: null, turnId: null, turnNo: 0,
    highBid: 0, highBidderId: null, roundBuys: [], lastReveal: [],
    winnerIds: [], lastAction: null, rounds: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** The 30 house cards, 1–30, one of each. */
export const buildHouses = (): number[] => Array.from({ length: 30 }, (_, i) => i + 1);
/** The 30 check cards: two void $0, two each of 2–15 (in $1,000 units). */
export function buildChecks(): number[] {
  const out = [0, 0];
  for (let v = 2; v <= 15; v++) out.push(v, v);
  return out;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);

/** Can the game start? 3–6 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

export const totalOf = (p: Player): number => p.money + p.checks.reduce((a, b) => a + b, 0);

/** Winners by the rulebook: highest total, then most unspent bills,
 *  then a shared victory. */
export function computeWinners(s: GameState): string[] {
  let best = -Infinity; let bestBills = -Infinity;
  for (const p of s.players) {
    const t = totalOf(p);
    if (t > best || (t === best && p.money > bestBills)) { best = t; bestBills = p.money; }
  }
  return s.players.filter(p => totalOf(p) === best && p.money === bestBills).map(p => p.id);
}

function record(s: GameState, player: Player, kind: ActionKind, extra?: Partial<LastAction>): void {
  s.lastAction = { kind, playerId: player.id, playerName: player.name, turnNo: s.turnNo, ...extra };
}

/* ---------- setup & round flow ---------- */

export function startGame(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  s.houseDeck = shuffle(buildHouses(), rng);
  s.checkDeck = shuffle(buildChecks(), rng);
  const removed = removedFor(n);
  if (removed > 0) { s.houseDeck.splice(0, removed); s.checkDeck.splice(0, removed); }
  for (const p of s.players) {
    p.money = billsFor(n);
    p.houses = []; p.checks = []; p.bid = 0; p.passed = false; p.picked = null;
  }
  s.tableHouses = []; s.tableChecks = [];
  s.rounds = []; s.roundBuys = []; s.lastReveal = [];
  s.winnerIds = []; s.lastAction = null; s.turnNo = 0;
  s.phase = 'playing';
  // The rulebook's first player is random.
  const starter = s.players[Math.floor(rng() * n)] ?? s.players[0];
  s.starterId = starter.id;
  s.roundNo = 0;
  nextBuyRound(s);
}

/** Deal the next buying round, or move to selling when the house deck
 *  is exhausted. The starter is whoever took the last house. */
function nextBuyRound(s: GameState): void {
  if (s.houseDeck.length === 0) { startSelling(s); return; }
  s.stage = 'buy';
  s.roundNo += 1;
  s.tableHouses = s.houseDeck.splice(0, s.players.length).sort((a, b) => a - b);
  s.tableChecks = [];
  s.highBid = 0; s.highBidderId = null; s.roundBuys = [];
  for (const p of s.players) { p.bid = 0; p.passed = false; p.picked = null; }
  s.turnId = s.starterId;
  s.turnNo += 1;
  armClock(s);
}

function startSelling(s: GameState): void {
  s.roundNo = 0;
  nextSellRound(s);
}

/** Deal the next selling round, or end the game when every house is
 *  sold. */
function nextSellRound(s: GameState): void {
  if (s.checkDeck.length === 0) { endGame(s); return; }
  s.stage = 'sell';
  s.roundNo += 1;
  s.tableChecks = s.checkDeck.splice(0, s.players.length).sort((a, b) => b - a);
  s.tableHouses = [];
  s.lastReveal = [];
  for (const p of s.players) p.picked = null;
  s.turnId = null;
  s.turnNo += 1;
  armClock(s);
}

function endGame(s: GameState): void {
  s.phase = 'results';
  s.winnerIds = computeWinners(s);
  s.turnId = null;
  s.turnEndsAt = null;
}

/** Next player still in the buying round, clockwise from `from`
 *  (exclusive). Disconnected players are NOT skipped — passing has real
 *  consequences, so the host auto-passes them in seat order. */
function nextInRound(s: GameState, from: Player): Player | null {
  const i = s.players.findIndex(p => p.id === from.id);
  for (let k = 1; k <= s.players.length; k++) {
    const p = s.players[(i + k) % s.players.length];
    if (!p.passed) return p;
  }
  return null;
}

const stillIn = (s: GameState) => s.players.filter(p => !p.passed);

/* ---------- buying ---------- */

/** Bid `amount` in total (not the raise size). Must beat the current
 *  high bid and be payable from uncommitted bills + the current bid. */
export function placeBid(s: GameState, player: Player, amount: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'buy' || s.turnId !== player.id) return false;
  if (player.passed) return false;
  if (!Number.isInteger(amount) || amount <= s.highBid) return false;
  const extra = amount - player.bid;
  if (extra <= 0 || extra > player.money) return false;
  player.money -= extra;
  player.bid = amount;
  s.highBid = amount;
  s.highBidderId = player.id;
  record(s, player, 'bid', { amount });
  const next = nextInRound(s, player);
  if (!next || next.id === player.id) { settleBuyRound(s); return true; }
  s.turnId = next.id;
  s.turnNo += 1;
  armClock(s);
  return true;
}

/** Pass: take the lowest house still on the table, take back half the
 *  bid rounded down, the rest leaves the game. When one player
 *  remains they pay their full bid and take the last house. */
export function passBid(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'buy' || s.turnId !== player.id) return false;
  if (player.passed) return false;
  const house = s.tableHouses.shift();
  if (house === undefined) return false;
  const refund = Math.floor(player.bid / 2);
  player.money += refund;
  player.houses.push(house);
  player.passed = true;
  s.roundBuys.push({ playerId: player.id, playerName: player.name, house, paid: player.bid - refund });
  record(s, player, 'pass', { house, refund, amount: player.bid });
  player.bid = 0;
  const remaining = stillIn(s);
  if (remaining.length <= 1) { settleBuyRound(s); return true; }
  const next = nextInRound(s, player);
  s.turnId = next ? next.id : null;
  s.turnNo += 1;
  armClock(s);
  return true;
}

/** The last player in takes the last house and pays their full bid,
 *  then starts the next round. */
function settleBuyRound(s: GameState): void {
  const winner = stillIn(s)[0] ?? byId(s, s.highBidderId);
  if (winner && s.tableHouses.length > 0) {
    const house = s.tableHouses.shift()!;
    winner.houses.push(house);
    s.roundBuys.push({ playerId: winner.id, playerName: winner.name, house, paid: winner.bid });
    record(s, winner, 'winHouse', { house, amount: winner.bid });
    winner.bid = 0;
    s.starterId = winner.id;
  }
  s.rounds.push({ kind: 'buy', round: s.roundNo, buys: [...s.roundBuys] });
  s.roundBuys = [];
  s.tableHouses = [];
  nextBuyRound(s);
}

/* ---------- selling ---------- */

/** Secretly pick one house from hand for this selling round. When
 *  everyone has picked, the reveal resolves at once. */
export function pickHouse(s: GameState, player: Player, house: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'sell') return false;
  if (player.picked !== null) return false;
  if (!player.houses.includes(house)) return false;
  player.picked = house;
  if (s.players.every(p => p.picked !== null)) resolveSellRound(s);
  return true;
}

/** Simultaneous reveal: highest house takes the highest check, and so
 *  on down. The reveal stage pauses so the table can see the pairing;
 *  the host advances it with advanceSell(). */
function resolveSellRound(s: GameState): void {
  const ranked = [...s.players].sort((a, b) => (b.picked ?? 0) - (a.picked ?? 0));
  const checks = [...s.tableChecks].sort((a, b) => b - a);
  const sells: SellRecord[] = ranked.map((p, i) => ({
    playerId: p.id, playerName: p.name, house: p.picked!, check: checks[i],
  }));
  for (const rec of sells) {
    const p = byId(s, rec.playerId)!;
    p.houses = p.houses.filter(h => h !== rec.house);
    p.checks.push(rec.check);
  }
  s.lastReveal = sells;
  s.rounds.push({ kind: 'sell', round: s.roundNo, sells });
  s.stage = 'sellReveal';
  s.turnEndsAt = null;
  const top = sells[0];
  if (top) record(s, byId(s, top.playerId)!, 'sellReveal', { house: top.house, amount: top.check });
}

/** Host timer: after the reveal pause, deal the next selling round
 *  (or end the game). */
export function advanceSell(s: GameState): boolean {
  if (s.phase !== 'playing' || s.stage !== 'sellReveal') return false;
  nextSellRound(s);
  return true;
}

/* ---------- defaults (timer / disconnect) ---------- */

/** The sensible forgotten-action house: the middle of the sorted hand. */
export function middleHouse(p: Player): number | null {
  if (p.houses.length === 0) return null;
  const sorted = [...p.houses].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Timer default, never a silent skip and never a stuck table:
 *  buying ⇒ the turn player passes (a real action: lowest house, half
 *  bid back); selling ⇒ everyone who has not picked plays their middle
 *  house. */
export function autoStep(s: GameState): void {
  if (s.phase !== 'playing') return;
  if (s.stage === 'buy') {
    const p = byId(s, s.turnId);
    if (p && !p.passed) passBid(s, p);
  } else if (s.stage === 'sell') {
    for (const p of s.players) {
      if (p.picked === null) {
        const h = middleHouse(p);
        if (h !== null) pickHouse(s, p, h);
      }
    }
  } else if (s.stage === 'sellReveal') {
    advanceSell(s);
  }
}

/** A disconnected player never holds the table: if it is their bid
 *  turn they pass at once; in selling their middle house is played at
 *  once. Called by the host on disconnect (and when the turn reaches
 *  a disconnected seat). */
export function autoForDisconnected(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || player.connected) return false;
  if (s.stage === 'buy' && s.turnId === player.id && !player.passed) return passBid(s, player);
  if (s.stage === 'sell' && player.picked === null) {
    const h = middleHouse(player);
    if (h !== null) return pickHouse(s, player, h);
  }
  return false;
}

/* ---------- bots ---------- */

export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

let botSeq = 0;

export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, isBot: true,
    money: 0, houses: [], checks: [], bid: 0, passed: false, picked: null,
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

/** Public state: NEVER carries money, hands or checks. What IS public:
 *  the table cards, bids, who passed / picked, house & check COUNTS,
 *  the last action and the current selling reveal. The full recap is
 *  published only at results (checks are face down during play), when
 *  every player's breakdown becomes public too. */
export function publicState(s: GameState) {
  const results = s.phase === 'results';
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    tableHouses: [...s.tableHouses],
    tableChecks: [...s.tableChecks],
    houseDeckCount: s.houseDeck.length,
    checkDeckCount: s.checkDeck.length,
    roundNo: s.roundNo,
    roundsTotal: roundsFor(Math.max(MIN_PLAYERS, s.players.length)),
    starterId: s.starterId,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    turnNo: s.turnNo,
    highBid: s.highBid,
    highBidderId: s.highBidderId,
    lastReveal: s.lastReveal.map(r => ({ ...r })),
    lastAction: s.lastAction ? { ...s.lastAction } : null,
    rounds: results ? s.rounds.map(r => ({
      kind: r.kind, round: r.round,
      buys: r.buys?.map(b => ({ ...b })),
      sells: r.sells?.map(x => ({ ...x })),
    })) : [],
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      houseCount: p.houses.length,
      checkCount: p.checks.length,
      bid: p.bid,
      passed: p.passed,
      picked: p.picked !== null,
      ...(results ? {
        money: p.money,
        checksSum: p.checks.reduce((a, b) => a + b, 0),
        total: totalOf(p),
      } : {}),
    })),
  };
}

/** Private state for one viewer: my bills, my houses, my checks, my
 *  pick. Nobody else's secrets ever travel here. */
export function privateState(s: GameState, me: Player) {
  return {
    money: me.money,
    houses: [...me.houses].sort((a, b) => a - b),
    checks: [...me.checks],
    checksSum: me.checks.reduce((a, b) => a + b, 0),
    picked: me.picked,
    canAct: s.phase === 'playing' && ((s.stage === 'buy' && s.turnId === me.id) || (s.stage === 'sell' && me.picked === null)),
  };
}
