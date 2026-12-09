// Cockroach Poker — rules engine. One source of truth for the game's
// rules, used by the browser host
// (client/src/games/cockroach-poker/hostEngine.ts). The dedicated
// Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED); the
// public MQTT/PeerJS transports use the browser host engine.
//
// Cockroach Poker (Kakerlakenpoker), Jacques Zeimet, Drei Magier
// Spiele 2004, art. 40829. Rules re-verified 2026-12-09 against the
// official Drei Magier rulebook (via Wikipedia + boardgamearchive +
// studboards, all following the manufacturer's base-game rulebook).
// 2–6 players, 64 cards: 8 creature types × 8 copies (cockroach, bat,
// fly, toad, rat, scorpion, spider, stink bug). All 64 cards are dealt
// (unequal hands are normal); the official 2-player variant sets aside
// 10 random cards face down, unseen, and deals 27 each. On your turn
// you pass one card face down to another player and claim a creature
// (true or false). The recipient either judges — says "true" or
// "false" BEFORE looking, then the card is revealed: a correct guess
// sends the card face up to the LAST passer, a wrong guess keeps it
// face up in front of the recipient — or peeks at the card and passes
// it face down to a player who has not yet seen it, with a new claim
// (same or different). The last player who has not seen the card MUST
// judge. Whoever takes the face-up card starts the next round. The
// game ends at once when a player has 4 face-up cards of the same
// creature, or when the player who must start a round has no cards
// left in hand — that player loses, everyone else wins. Playing your
// last hand card is NOT an immediate loss (the pass chain resolves
// first). Collecting one of all 8 types is NOT a loss in the base
// game (that is the Royal spin-off's rule).
export type Creature =
  | 'cockroach' | 'bat' | 'fly' | 'toad'
  | 'rat' | 'scorpion' | 'spider' | 'stinkbug';

export const CREATURES: Creature[] = [
  'cockroach', 'bat', 'fly', 'toad', 'rat', 'scorpion', 'spider', 'stinkbug',
];

export interface Card { id: string; kind: Creature }

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'offer' | 'decide' | 'pass';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
/** Copies of each creature in the deck. */
export const COPIES_PER_CREATURE = 8;
/** Cards set aside unseen in the official 2-player variant. */
export const TWO_PLAYER_SET_ASIDE = 10;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  hand: Card[];
  /** Face-up cards collected in front of the player (public). */
  display: Card[];
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface RoundRecord {
  round: number;
  /** The player who started the chain (first offer). */
  starterId: string;
  starterName: string;
  /** The player who passed the card to the judge. */
  giverId: string;
  giverName: string;
  judgeId: string;
  judgeName: string;
  /** The claim the judge judged. */
  claim: Creature;
  actualKind: Creature;
  guess: boolean; // true = judge said "true", false = judge said "false"
  correct: boolean;
  takerId: string;
  takerName: string;
  /** Names in the pass chain, first offerer first. */
  chain: string[];
}

export interface LastReveal {
  actualKind: Creature;
  claim: Creature;
  guess: boolean;
  correct: boolean;
  judgeId: string;
  judgeName: string;
  takerId: string;
  takerName: string;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage | null;
  config: Config;
  players: Player[];
  /** The 10 cards set aside unseen in a 2-player game (never revealed). */
  setAside: Card[];
  /** The card currently being passed. SECRET kind — only the first
   *  giver and the players who peeked know what it is. */
  current: {
    card: Card;
    claim: Creature;
    /** The player who passed the card last (the one the judge judges). */
    giverId: string;
    recipientId: string;
    /** Players who have seen the card: the first giver + peekers.
     *  Public — the pass chain is visible to everyone. */
    seenBy: string[];
    /** Who started this chain (first offerer). */
    starterId: string;
    /** Pass chain so far, first offerer first (public). */
    chain: string[];
  } | null;
  /** The player who must act now (offerer / recipient / passer). */
  turnId: string | null;
  roundNo: number;
  rounds: RoundRecord[];
  /** The last resolved card, for the UI's reveal banner. */
  lastReveal: LastReveal | null;
  loserId: string | null;
  /** Everyone except the loser wins. */
  winnerIds: string[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: null, config: { ...DEFAULT_CONFIG },
    players: [], setAside: [], current: null, turnId: null,
    roundNo: 0, rounds: [], lastReveal: null, loserId: null, winnerIds: [],
    turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
const isActive = (p?: Player | null) => !!p && p.connected;
/** Players who have not yet seen the current card AND are not its
 *  current recipient — the legal pass targets. The recipient is
 *  excluded: they are about to see the card by peeking, and a card is
 *  never passed to its own holder. In a 2-player game this is empty,
 *  so the recipient must always judge. */
export function unseenPlayers(s: GameState): Player[] {
  if (!s.current) return [];
  return s.players.filter(p => p.id !== s.current!.recipientId && !s.current!.seenBy.includes(p.id));
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Can the game start? 2–6 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const kind of CREATURES) {
    for (let i = 0; i < COPIES_PER_CREATURE; i++) deck.push({ id: `${kind}-${i}`, kind });
  }
  return deck;
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  const deck = shuffle(buildDeck(), rng);
  const ps = connectedPlayers(s);
  s.setAside = [];
  if (ps.length === 2) {
    // Official 2-player variant: 10 random cards are set aside unseen.
    s.setAside = deck.splice(0, TWO_PLAYER_SET_ASIDE);
  }
  for (const p of ps) { p.hand = []; p.display = []; }
  // Deal round-robin until the deck is empty (unequal hands normal).
  let i = 0;
  while (deck.length) {
    ps[i % ps.length].hand.push(deck.pop()!);
    i += 1;
  }
  s.rounds = [];
  s.lastReveal = null;
  s.loserId = null;
  s.winnerIds = [];
  s.roundNo = 0;
  s.current = null;
  s.phase = 'playing';
  s.stage = 'offer';
  s.turnId = ps[Math.floor(rng() * ps.length)].id;
  armClock(s);
}

function endGame(s: GameState, loserId: string): void {
  s.loserId = loserId;
  s.winnerIds = s.players.filter(p => p.id !== loserId).map(p => p.id);
  s.phase = 'results';
  s.stage = null;
  s.turnId = null;
  s.turnEndsAt = null;
  s.current = null;
}

/** Count face-up cards of one creature in front of a player. */
export function displayCount(s: GameState, playerId: string, kind: Creature): number {
  const p = byId(s, playerId);
  return p ? p.display.filter(c => c.kind === kind).length : 0;
}

/** The player who takes the face-up card starts the next round. If
 *  they have 4 of the card's kind they lose at once; if they have no
 *  cards left in hand to start with, they lose too. Otherwise the
 *  next offer opens with them. */
function afterCardTaken(s: GameState, takerId: string, record: RoundRecord): void {
  const taker = byId(s, takerId);
  s.rounds.push(record);
  s.roundNo += 1;
  s.current = null;
  if (taker && displayCount(s, takerId, record.actualKind) >= 4) {
    endGame(s, takerId);
    return;
  }
  if (taker && taker.hand.length === 0) {
    // Must start the next round with no cards left: loses.
    endGame(s, takerId);
    return;
  }
  s.stage = 'offer';
  s.turnId = takerId;
  armClock(s);
}

/* ---------- round actions ---------- */

/** Offer: pass a card from your hand face down to another player and
 *  claim a creature (true or false). */
export function offer(s: GameState, player: Player, cardId: string, targetId: string, claim: Creature): boolean {
  if (s.phase !== 'playing' || s.stage !== 'offer') return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  if (!CREATURES.includes(claim)) return false;
  const target = byId(s, targetId);
  if (!target || target.id === player.id) return false;
  const i = player.hand.findIndex(c => c.id === cardId);
  if (i < 0) return false;
  const [card] = player.hand.splice(i, 1);
  s.current = {
    card, claim, giverId: player.id, recipientId: target.id,
    seenBy: [player.id], starterId: player.id, chain: [player.id],
  };
  s.stage = 'decide';
  s.turnId = target.id;
  armClock(s);
  return true;
}

/** Judge: the recipient says "true" (believes the claim) or "false"
 *  BEFORE looking, then the card is revealed. A correct guess sends
 *  the card face up to the last passer; a wrong guess keeps it face
 *  up in front of the recipient. */
export function judge(s: GameState, player: Player, guess: boolean): boolean {
  if (s.phase !== 'playing' || s.stage !== 'decide' || !s.current) return false;
  if (s.turnId !== player.id || s.current.recipientId !== player.id) return false;
  if (typeof guess !== 'boolean') return false;
  const cur = s.current;
  const correct = guess === (cur.claim === cur.card.kind);
  const takerId = correct ? cur.giverId : player.id;
  const taker = byId(s, takerId);
  if (!taker) return false;
  taker.display.push(cur.card);
  const giver = byId(s, cur.giverId);
  s.lastReveal = {
    actualKind: cur.card.kind, claim: cur.claim, guess, correct,
    judgeId: player.id, judgeName: player.name,
    takerId, takerName: taker.name,
  };
  afterCardTaken(s, takerId, {
    round: s.roundNo + 1,
    starterId: cur.starterId,
    starterName: byId(s, cur.starterId)?.name ?? '',
    giverId: cur.giverId,
    giverName: giver?.name ?? '',
    judgeId: player.id,
    judgeName: player.name,
    claim: cur.claim,
    actualKind: cur.card.kind,
    guess, correct, takerId, takerName: taker.name,
    chain: [...cur.chain],
  });
  return true;
}

/** Peek: the recipient secretly looks at the card — the first step of
 *  passing it on. Only allowed while some other player has not yet
 *  seen the card; the last unseen player must judge instead. */
export function peek(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'decide' || !s.current) return false;
  if (s.turnId !== player.id || s.current.recipientId !== player.id) return false;
  if (unseenPlayers(s).length === 0) return false;
  if (!s.current.seenBy.includes(player.id)) s.current.seenBy.push(player.id);
  s.stage = 'pass';
  armClock(s);
  return true;
}

/** Pass on: after peeking, slide the card face down to a player who
 *  has not yet seen it, with a new claim (same or different). */
export function passOn(s: GameState, player: Player, targetId: string, claim: Creature): boolean {
  if (s.phase !== 'playing' || s.stage !== 'pass' || !s.current) return false;
  if (s.turnId !== player.id || s.current.recipientId !== player.id) return false;
  if (!CREATURES.includes(claim)) return false;
  const target = byId(s, targetId);
  if (!target || target.id === player.id) return false;
  if (s.current.seenBy.includes(target.id)) return false;
  s.current.claim = claim;
  s.current.giverId = player.id;
  s.current.recipientId = target.id;
  s.current.chain.push(player.id);
  s.stage = 'decide';
  s.turnId = target.id;
  armClock(s);
  return true;
}

/** Timer / disconnect defaults (never a silent skip, never a stuck
 *  table): a forgotten offer passes a random card to a random player
 *  with a random claim; a forgotten judgement peeks and passes on when
 *  someone is left unseen, otherwise judges at random; a forgotten
 *  pass-on picks a random unseen player and a random claim. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  if (s.stage === 'offer') {
    const p = byId(s, s.turnId);
    if (!p || p.hand.length === 0) return;
    const others = s.players.filter(x => x.id !== p.id);
    if (!others.length) return;
    const card = pick(p.hand);
    const claim: Creature = rng() < 0.5 ? card.kind : pick(CREATURES.filter(c => c !== card.kind));
    offer(s, p, card.id, pick(others).id, claim);
    return;
  }
  if (s.stage === 'decide') {
    const p = byId(s, s.turnId);
    if (!p) return;
    if (unseenPlayers(s).length > 0) {
      if (peek(s, p)) { autoPassOn(s, p, rng); return; }
    }
    judge(s, p, rng() < 0.5);
    return;
  }
  if (s.stage === 'pass') {
    const p = byId(s, s.turnId);
    if (p) autoPassOn(s, p, rng);
  }
}

function autoPassOn(s: GameState, p: Player, rng: () => number = Math.random): void {
  const unseen = unseenPlayers(s);
  if (!unseen.length) return;
  const target = unseen[Math.floor(rng() * unseen.length)];
  const kind = s.current?.card.kind;
  const claim: Creature = kind && rng() < 0.5 ? kind : CREATURES[Math.floor(rng() * CREATURES.length)];
  passOn(s, p, target.id, claim);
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
    hand: [], display: [],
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

/** Public state: NEVER carries the kind of the card being passed, any
 *  player's hand, or the set-aside cards. Face-up displays are public
 *  (everyone counts them), the claim and the pass chain are public
 *  (everyone hears them), and a revealed card's kind is public (the
 *  whole table saw it turn over). */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    /** The card in transit: claim + giver + recipient + chain only.
     *  Its kind is NEVER here. */
    current: s.current ? {
      claim: s.current.claim,
      giverId: s.current.giverId,
      giverName: byId(s, s.current.giverId)?.name ?? '',
      recipientId: s.current.recipientId,
      recipientName: byId(s, s.current.recipientId)?.name ?? '',
      seenBy: [...s.current.seenBy],
      chain: [...s.current.chain],
      chainNames: s.current.chain.map(id => byId(s, id)?.name ?? ''),
      starterId: s.current.starterId,
    } : null,
    /** Players who have not yet seen the card (legal pass targets). */
    unseenIds: unseenPlayers(s).map(p => p.id),
    roundNo: s.roundNo,
    rounds: s.rounds.map(r => ({ ...r, chain: [...r.chain] })),
    lastReveal: s.lastReveal ? { ...s.lastReveal } : null,
    loserId: s.loserId,
    loserName: byId(s, s.loserId)?.name ?? null,
    winnerIds: [...s.winnerIds],
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length,
      /** Face-up display, grouped by creature (public). */
      display: CREATURES.map(kind => ({ kind, count: p.display.filter(c => c.kind === kind).length }))
        .filter(g => g.count > 0),
      displayTotal: p.display.length,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  const knowsCard = !!s.current
    && (s.current.giverId === me.id
      || s.current.starterId === me.id
      || s.current.seenBy.includes(me.id));
  // Note: the current giver is always in seenBy (the first giver is
  // added at offer time, peekers are added by peek), so seenBy alone
  // decides it — the giverId/starterId checks are belt-and-braces.
  return {
    /** My own hand (kinds) — nobody else's. */
    hand: me.hand.map(c => ({ id: c.id, kind: c.kind })),
    /** The kind of the card in transit, ONLY if I offered it or I
     *  peeked at it this chain. Otherwise null — I must judge blind. */
    knownCardKind: knowsCard && s.current ? s.current.card.kind : null,
    /** I have peeked and must pass the card on now. */
    mustPass: s.stage === 'pass' && s.turnId === me.id,
  };
}
