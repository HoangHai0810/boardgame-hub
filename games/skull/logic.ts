// Skull — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/skull/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Skull (Skull & Roses), Hervé Marly, Lui-même 2011 — As d'Or 2011.
// Rules re-verified 2026-12-08 against the official Lui-même 2013
// rulebook ("Skulls and Roses Rules"), Board Game Arena's official
// game help and nathan-long.com — all three agree on every point.
// 3–6 players, 4 discs each (3 roses + 1 skull). Each round: everyone
// antes one disc face down; then, clockwise from the first player,
// each player adds a disc or opens a challenge (a bid 1..discs on the
// table); the bid then goes around — raise or pass — until the highest
// bidder is the challenger. The challenger flips exactly the bid
// number of discs, own stack first (top down, only up to the bid),
// then any opponent's top disc, one at a time. All roses: the
// challenge is won (+1 point; 2 points wins the game). A skull: the
// challenge fails and the challenger loses one disc for good — the
// skull's owner picks it blind when it is theirs, the challenger
// chooses when it is their own; the lost disc's kind is never
// revealed to anyone but the challenger. Losing the last disc
// eliminates a player; the last player standing wins. Next round the
// challenger goes first, unless eliminated — then the skull's owner
// goes first (own-skull self-elimination: the next player clockwise
// goes first, a BGA-style auto-pick documented in "Cách chơi").
export type DiscKind = 'rose' | 'skull';
export interface Disc { id: string; kind: DiscKind }

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'ante' | 'place' | 'bid' | 'flip' | 'chooseLose';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
/** Challenges won to win the game. */
export const POINTS_TO_WIN = 2;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  hand: Disc[];
  points: number;
  eliminated: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface FlippedDisc { playerId: string; kind: DiscKind }
export interface RoundRecord {
  round: number;
  challengerId: string;
  challengerName: string;
  bid: number;
  outcome: 'win' | 'fail';
  /** Who owned the revealed skull (fail only). */
  skullOwnerId: string | null;
  skullOwnerName: string | null;
  flips: { playerId: string; playerName: string; kind: DiscKind }[];
  pointsAfter: number;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage | null;
  config: Config;
  players: Player[];
  /** Face-down stacks this round, bottom → top (top = last element).
   *  SECRET kinds — only the counts are public. */
  stacks: Record<string, Disc[]>;
  /** Discs revealed by the current challenge, in flip order (public). */
  flipped: FlippedDisc[];
  /** Players who have anted this round. */
  anted: string[];
  firstPlayerId: string | null;
  turnId: string | null;
  bid: { amount: number; bidderId: string } | null;
  passedBid: string[];
  challengerId: string | null;
  flipsDone: number;
  /** Whose skull ended the challenge, while the loser picks a disc. */
  pendingSkullOwnerId: string | null;
  roundNo: number;
  rounds: RoundRecord[];
  winnerId: string | null;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: null, config: { ...DEFAULT_CONFIG },
    players: [], stacks: {}, flipped: [], anted: [],
    firstPlayerId: null, turnId: null, bid: null, passedBid: [],
    challengerId: null, flipsDone: 0, pendingSkullOwnerId: null,
    roundNo: 0, rounds: [], winnerId: null, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
/** Players still in the game (elimination is the only exit). */
export const activePlayers = (s: GameState) => s.players.filter(p => !p.eliminated);
const isActive = (p?: Player | null) => !!p && !p.eliminated;

/** Total face-down discs on the table this round. */
export function totalDiscs(s: GameState): number {
  return Object.values(s.stacks).reduce((n, st) => n + st.length, 0);
}

/** Unflipped discs left in a player's stack. */
function stackRemaining(s: GameState, playerId: string): number {
  const placed = s.stacks[playerId]?.length ?? 0;
  const flipped = s.flipped.filter(f => f.playerId === playerId).length;
  return placed - flipped;
}

/** Stacks the challenger may legally flip next: their own stack
 *  first (while it still has unflipped discs), otherwise any other
 *  player's stack with unflipped discs. */
export function legalFlipTargets(s: GameState): string[] {
  if (s.phase !== 'playing' || s.stage !== 'flip' || !s.challengerId) return [];
  const own = stackRemaining(s, s.challengerId);
  if (own > 0) return [s.challengerId];
  return activePlayers(s)
    .filter(p => p.id !== s.challengerId && stackRemaining(s, p.id) > 0)
    .map(p => p.id);
}

/** Next active player clockwise after `id` in seat order. */
export function nextActiveAfter(s: GameState, id: string | null): string | null {
  const n = s.players.length;
  if (!n) return null;
  const cur = s.players.findIndex(p => p.id === id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(cur + k) % n];
    if (isActive(p)) return p.id;
  }
  return null;
}

/** Next player in the bidding cycle after `id`: active, not passed,
 *  and not the current highest bidder (the bidder has no turn until
 *  someone outbids them). */
function nextBidder(s: GameState, afterId: string): string | null {
  const n = s.players.length;
  if (!n || !s.bid) return null;
  const cur = s.players.findIndex(p => p.id === afterId);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(cur + k) % n];
    if (isActive(p) && p.id !== s.bid.bidderId && !s.passedBid.includes(p.id)) return p.id;
  }
  return null;
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Can the game start? 3–6 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function dealHand(playerId: string): Disc[] {
  return [
    { id: `${playerId}-rose-1`, kind: 'rose' },
    { id: `${playerId}-rose-2`, kind: 'rose' },
    { id: `${playerId}-rose-3`, kind: 'rose' },
    { id: `${playerId}-skull`, kind: 'skull' },
  ];
}

function newRound(s: GameState, firstPlayerId: string): void {
  s.stacks = {};
  s.flipped = [];
  s.anted = [];
  s.bid = null;
  s.passedBid = [];
  s.challengerId = null;
  s.flipsDone = 0;
  s.pendingSkullOwnerId = null;
  s.firstPlayerId = firstPlayerId;
  s.turnId = null;
  s.stage = 'ante';
  s.roundNo += 1;
  // A disconnected player never holds the table: their ante is a
  // random disc, placed at once (the timer is off by default, so
  // waiting for them would stall the round forever).
  for (const p of activePlayers(s)) {
    if (!p.connected) anteRandom(s, p);
  }
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  for (const p of s.players) {
    p.hand = shuffle(dealHand(p.id), rng);
    p.points = 0;
    p.eliminated = false;
  }
  s.rounds = [];
  s.winnerId = null;
  s.roundNo = 0;
  s.phase = 'playing';
  const ps = activePlayers(s);
  newRound(s, ps[Math.floor(rng() * ps.length)].id);
}

function endGame(s: GameState, winnerId: string): void {
  s.winnerId = winnerId;
  s.phase = 'results';
  s.stage = null;
  s.turnId = null;
  s.turnEndsAt = null;
}

/** All stacks return to their owners' hands; the round is over. */
function returnDiscs(s: GameState): void {
  for (const p of s.players) {
    const st = s.stacks[p.id] ?? [];
    if (st.length) p.hand.push(...st);
  }
  s.stacks = {};
}

function recordRound(s: GameState, outcome: 'win' | 'fail', skullOwnerId: string | null): void {
  const ch = byId(s, s.challengerId);
  const owner = skullOwnerId ? byId(s, skullOwnerId) : null;
  s.rounds.push({
    round: s.roundNo,
    challengerId: s.challengerId!,
    challengerName: ch?.name ?? '',
    bid: s.bid?.amount ?? 0,
    outcome,
    skullOwnerId,
    skullOwnerName: owner?.name ?? null,
    flips: s.flipped.map(f => ({
      playerId: f.playerId,
      playerName: byId(s, f.playerId)?.name ?? '',
      kind: f.kind,
    })),
    pointsAfter: ch?.points ?? 0,
  });
}

function winChallenge(s: GameState): void {
  const ch = byId(s, s.challengerId);
  if (ch) ch.points += 1;
  recordRound(s, 'win', null);
  returnDiscs(s);
  s.flipped = [];
  if (ch && ch.points >= POINTS_TO_WIN) { endGame(s, ch.id); return; }
  newRound(s, s.challengerId!);
}

/** After the loser has lost one disc: elimination / last-player win /
 *  next round with the right first player. `skullOwnerId` is who owned
 *  the revealed skull. */
function afterLoss(s: GameState, skullOwnerId: string): void {
  const ch = byId(s, s.challengerId);
  const eliminated = !!ch && ch.hand.length === 0;
  if (ch && eliminated) ch.eliminated = true;
  const alive = activePlayers(s);
  if (alive.length === 1) { endGame(s, alive[0].id); return; }
  let first: string | null;
  if (!eliminated) first = s.challengerId;
  else if (skullOwnerId === s.challengerId) first = nextActiveAfter(s, s.challengerId);
  else first = skullOwnerId;
  newRound(s, first ?? alive[0].id);
}

function failChallenge(s: GameState, skullOwnerId: string): void {
  recordRound(s, 'fail', skullOwnerId);
  returnDiscs(s);
  s.flipped = [];
  s.pendingSkullOwnerId = skullOwnerId;
  if (skullOwnerId === s.challengerId) {
    // Own skull: the challenger chooses which disc to lose.
    s.stage = 'chooseLose';
    s.turnId = s.challengerId;
    armClock(s);
    return;
  }
  // An opponent's skull: that player picks blind — the server draws
  // a random disc from the challenger's hand (the kind stays secret).
  const ch = byId(s, s.challengerId);
  if (ch && ch.hand.length > 0) {
    const i = Math.floor(Math.random() * ch.hand.length);
    ch.hand.splice(i, 1);
  }
  afterLoss(s, skullOwnerId);
}

/* ---------- round actions ---------- */

/** The ante: every active player puts one disc face down, at the same
 *  time. When the last one is in, the place phase opens with the
 *  first player. */
export function ante(s: GameState, player: Player, discId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'ante') return false;
  if (!isActive(player) || s.anted.includes(player.id)) return false;
  const i = player.hand.findIndex(d => d.id === discId);
  if (i < 0) return false;
  const [disc] = player.hand.splice(i, 1);
  (s.stacks[player.id] ??= []).push(disc);
  s.anted.push(player.id);
  if (activePlayers(s).every(p => s.anted.includes(p.id))) {
    s.stage = 'place';
    s.turnId = s.firstPlayerId;
    armClock(s);
  }
  return true;
}

/** Ante a random disc (timeout / disconnect default). */
export function anteRandom(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (player.hand.length === 0) return false;
  const disc = player.hand[Math.floor(rng() * player.hand.length)];
  return ante(s, player, disc.id);
}

/** Add one more disc to your own stack. */
export function place(s: GameState, player: Player, discId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'place') return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  if (player.hand.length === 0) return false; // no discs left: must challenge
  const i = player.hand.findIndex(d => d.id === discId);
  if (i < 0) return false;
  const [disc] = player.hand.splice(i, 1);
  (s.stacks[player.id] ??= []).push(disc);
  s.turnId = nextActiveAfter(s, player.id);
  armClock(s);
  return true;
}

/** Open the bidding with a number 1..discs on the table. A bid at the
 *  maximum ends the bidding at once — nobody can raise. */
export function challenge(s: GameState, player: Player, amount: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'place') return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  const total = totalDiscs(s);
  if (!Number.isInteger(amount) || amount < 1 || amount > total) return false;
  s.bid = { amount, bidderId: player.id };
  s.passedBid = [];
  s.stage = 'bid';
  if (amount >= total) { startFlip(s); return true; }
  s.turnId = nextBidder(s, player.id);
  armClock(s);
  return true;
}

/** Raise the bid (must be higher, at most the discs on the table). */
export function raiseBid(s: GameState, player: Player, amount: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'bid' || !s.bid) return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  if (player.id === s.bid.bidderId) return false;
  const total = totalDiscs(s);
  if (!Number.isInteger(amount) || amount <= s.bid.amount || amount > total) return false;
  s.bid = { amount, bidderId: player.id };
  if (amount >= total) { startFlip(s); return true; }
  s.turnId = nextBidder(s, player.id);
  armClock(s);
  return true;
}

/** Pass the bid. When every other active player has passed, the
 *  highest bidder becomes the challenger. */
export function passBid(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'bid' || !s.bid) return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  if (player.id === s.bid.bidderId) return false;
  if (s.passedBid.includes(player.id)) return false;
  s.passedBid.push(player.id);
  if (activePlayers(s).every(p => p.id === s.bid!.bidderId || s.passedBid.includes(p.id))) {
    startFlip(s);
    return true;
  }
  s.turnId = nextBidder(s, player.id);
  armClock(s);
  return true;
}

function startFlip(s: GameState): void {
  s.stage = 'flip';
  s.challengerId = s.bid!.bidderId;
  s.turnId = s.challengerId;
  s.flipsDone = 0;
  s.flipped = [];
  armClock(s);
}

/** Flip the top disc of a stack: your own stack first (while it still
 *  has unflipped discs), then any other player's stack, one at a time. */
export function flip(s: GameState, player: Player, targetId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'flip') return false;
  if (player.id !== s.challengerId || !s.bid) return false;
  if (!legalFlipTargets(s).includes(targetId)) return false;
  const stack = s.stacks[targetId];
  if (!stack || stack.length === 0) return false;
  const remaining = stackRemaining(s, targetId);
  if (remaining <= 0) return false;
  // The top disc is the last placed; flipped discs sit on top of it in
  // the stack, so the next unflipped one is at index length-1-flipped.
  const idx = stack.length - 1 - (s.flipped.filter(f => f.playerId === targetId).length);
  const disc = stack[idx];
  s.flipped.push({ playerId: targetId, kind: disc.kind });
  s.flipsDone += 1;
  if (disc.kind === 'skull') { failChallenge(s, targetId); return true; }
  if (s.flipsDone >= s.bid.amount) { winChallenge(s); return true; }
  armClock(s);
  return true;
}

/** The challenger hit their own skull: they choose which of their
 *  discs is lost for good. */
export function chooseLose(s: GameState, player: Player, discId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'chooseLose') return false;
  if (player.id !== s.challengerId) return false;
  const i = player.hand.findIndex(d => d.id === discId);
  if (i < 0) return false;
  player.hand.splice(i, 1);
  afterLoss(s, s.pendingSkullOwnerId ?? s.challengerId!);
  return true;
}

/** Timer / disconnect defaults (never a silent skip, never a stuck
 *  table): a forgotten ante antes a random disc; a forgotten place
 *  adds a random disc (or opens a bid of 1 with an empty hand); a
 *  forgotten bid passes; a forgotten flip flips the next legal disc
 *  (own stack first, then a random opponent stack); a forgotten
 *  lose-disc loses a random one. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  if (s.stage === 'ante') {
    for (const p of activePlayers(s)) {
      if (!s.anted.includes(p.id)) anteRandom(s, p, rng);
    }
    return;
  }
  if (s.stage === 'place') {
    const p = byId(s, s.turnId);
    if (!p) return;
    if (p.hand.length === 0) { challenge(s, p, 1); return; }
    const disc = p.hand[Math.floor(rng() * p.hand.length)];
    place(s, p, disc.id);
    return;
  }
  if (s.stage === 'bid') {
    const p = byId(s, s.turnId);
    if (p) passBid(s, p);
    return;
  }
  if (s.stage === 'flip') {
    const ch = byId(s, s.challengerId);
    if (!ch) return;
    const targets = legalFlipTargets(s);
    if (!targets.length) return;
    flip(s, ch, targets[Math.floor(rng() * targets.length)]);
    return;
  }
  if (s.stage === 'chooseLose') {
    const ch = byId(s, s.challengerId);
    if (!ch || ch.hand.length === 0) return;
    const disc = ch.hand[Math.floor(rng() * ch.hand.length)];
    chooseLose(s, ch, disc.id);
  }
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
    hand: [], points: 0, eliminated: false,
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

/** Public state: NEVER carries the kinds of the face-down stacks, any
 *  player's hand, or the kind of the disc lost after a failed
 *  challenge (only the challenger knows that, through their own hand
 *  in privateState). Revealed (flipped) discs are public — everyone
 *  saw them turn over. */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    firstPlayerId: s.firstPlayerId,
    firstPlayerName: byId(s, s.firstPlayerId)?.name ?? null,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    bid: s.bid ? { amount: s.bid.amount, bidderId: s.bid.bidderId, bidderName: byId(s, s.bid.bidderId)?.name ?? '' } : null,
    passedBid: [...s.passedBid],
    challengerId: s.challengerId,
    challengerName: byId(s, s.challengerId)?.name ?? null,
    flipsDone: s.flipsDone,
    totalDiscs: totalDiscs(s),
    roundNo: s.roundNo,
    anted: [...s.anted],
    /** Per-player table: unflipped stack count + revealed discs. */
    stacks: s.players.map(p => ({
      playerId: p.id,
      count: stackRemaining(s, p.id),
      flipped: s.flipped.filter(f => f.playerId === p.id).map(f => f.kind),
    })),
    flipTargets: legalFlipTargets(s),
    rounds: s.rounds.map(r => ({ ...r, flips: r.flips.map(f => ({ ...f })) })),
    winnerId: s.winnerId,
    winnerName: byId(s, s.winnerId)?.name ?? null,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length, points: p.points, eliminated: p.eliminated,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    /** My own hand (kinds) — nobody else's. */
    hand: me.hand.map(d => ({ id: d.id, kind: d.kind })),
    /** My own stack, bottom → top — so I know what I buried where. */
    myStack: (s.stacks[me.id] ?? []).map(d => d.kind),
    /** I hit my own skull and must pick a disc to lose. */
    canChooseLose: s.stage === 'chooseLose' && s.challengerId === me.id,
    isChallenger: s.challengerId === me.id,
    isFirstPlayer: s.firstPlayerId === me.id,
  };
}
