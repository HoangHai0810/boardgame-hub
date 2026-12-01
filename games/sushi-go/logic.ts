// Sushi Go! — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/sushi-go/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED);
// the public MQTT/PeerJS transports use the browser host engine.
//
// Rules (official Gamewright rulebook, Phil Walker-Harding — see
// sushi-go-design.md): 2–5 players, 3 rounds, simultaneous card
// drafting. Each round every player picks 1 card from their hand, all
// reveal at once, then pass the remaining hand left (round 2 passes
// right when the lobby variant is on). Hands shrink by exactly 1 per
// turn, so all hands stay in lockstep; when a 1-card hand is passed the
// receiver places it face-up at once, so a round is (hand size − 1)
// pick turns. A nigiri picked while an unused wasabi is already in
// front of you MUST go on top of it (triples its value, 1 nigiri per
// wasabi). Chopsticks already in front of you may be used on a later
// turn to pick 2 cards (max 1 per turn); the used chopsticks returns
// to your hand before passing, so it is passed on. Puddings are kept
// between rounds and scored at game end: most +6, fewest −6 (ties
// split, remainder ignored; all equal → nothing; 2-player game → no
// least penalty). Winner: most points; tie → most puddings; still
// tied → shared win.
export type Kind =
  | 'tempura' | 'sashimi' | 'dumpling'
  | 'maki1' | 'maki2' | 'maki3'
  | 'salmon' | 'squid' | 'egg'
  | 'pudding' | 'wasabi' | 'chopsticks';
export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'results';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;
export const ROUNDS = 3;
export const PICK_SECONDS_OPTIONS = [20, 30, 60] as const;

export interface Card { id: string; kind: Kind }
export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }
export interface FeedEvent { ts: number; actorId: string; kind: string; targetId?: string; count?: number }
export interface Config { pickSeconds: 20 | 30 | 45 | 0; passRightRound2: boolean }
/** pickSeconds 0 = "Tự do" (design v56): no pick clock, pickEndsAt stays null. */
export const DEFAULT_CONFIG: Config = { pickSeconds: 30, passRightRound2: false };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  /** Engine-side bot (added by the host in the lobby; always connected,
   *  counts toward the minimum player count). */
  isBot?: boolean;
  hand: Card[];
  /** Cards kept face-up this round (puddings go to `puddings` instead). */
  tableau: Card[];
  /** Nigiri card ids currently sitting on a wasabi (tripled value). */
  dipped: string[];
  /** Pudding cards kept between rounds. */
  puddings: Card[];
  score: number; wins: number;
}

export interface Pick { cardIds: string[]; useChopsticks: boolean }
export interface RoundBreakdown {
  maki: number; tempura: number; sashimi: number; dumpling: number; nigiri: number;
  total: number;
}
export interface RoundScore { round: number; per: Record<string, RoundBreakdown> }

export interface GameState {
  roomCode: string;
  phase: Phase;
  round: number;
  config: Config;
  players: Player[];
  deck: Card[];
  /** Pick turns taken this round (1-based). */
  turnCount: number;
  pickEndsAt: number | null;
  /** Picks recorded this turn, by player id. */
  picks: Record<string, Pick>;
  roundScores: RoundScore[];
  /** Pudding points awarded at game end, by player id. */
  puddingScores: Record<string, number>;
  winners: string[] | null;
  chat: ChatMsg[];
  feed: FeedEvent[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', round: 1, config: { ...DEFAULT_CONFIG },
    players: [], deck: [], turnCount: 0, pickEndsAt: null, picks: {},
    roundScores: [], puddingScores: {}, winners: null, chat: [], feed: [],
  };
}

/** The full 108-card deck (rulebook counts). */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  const add = (kind: Kind, n: number) => {
    for (let i = 0; i < n; i++) deck.push({ id: `${kind}-${i}`, kind });
  };
  add('tempura', 14); add('sashimi', 14); add('dumpling', 14);
  add('maki1', 6); add('maki2', 12); add('maki3', 8);
  add('salmon', 10); add('squid', 5); add('egg', 5);
  add('pudding', 10); add('wasabi', 6); add('chopsticks', 4);
  return deck;
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** Cards dealt per player per round (rulebook table). */
export function dealCount(nPlayers: number): number {
  return nPlayers <= 2 ? 10 : nPlayers === 3 ? 9 : nPlayers === 4 ? 8 : 7;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
export const isNigiri = (k: Kind) => k === 'salmon' || k === 'squid' || k === 'egg';
export const nigiriValue = (k: Kind) => (k === 'squid' ? 3 : k === 'salmon' ? 2 : 1);
export const makiIcons = (k: Kind) => (k === 'maki1' ? 1 : k === 'maki2' ? 2 : k === 'maki3' ? 3 : 0);
const DUMPLING_POINTS = [0, 1, 3, 6, 10, 15];

function feed(s: GameState, actorId: string, kind: string, targetId?: string, count?: number): void {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count });
  if (s.feed.length > 30) s.feed = s.feed.slice(-30);
}

/** Wasabi cards in front of this player that have no nigiri on them. */
export function unusedWasabi(p: Player): number {
  return p.tableau.filter(c => c.kind === 'wasabi').length - p.dipped.length;
}
export function hasChopsticks(p: Player): boolean {
  return p.tableau.some(c => c.kind === 'chopsticks');
}

/** Place one card face-up in front of a player, applying the wasabi
 *  rule (a nigiri MUST dip when an unused wasabi is in front of them)
 *  and the pudding rule (puddings are kept between rounds). `avail`
 *  is the unused-wasabi count to draw from when several cards are
 *  placed in one reveal — callers pass the pre-reveal count so a
 *  wasabi picked in the SAME reveal never dips a nigiri picked with
 *  it (rulebook: "already have a wasabi card in front of you"). */
function placeCard(p: Player, card: Card, avail: { n: number }): void {
  if (card.kind === 'pudding') { p.puddings.push(card); return; }
  if (isNigiri(card.kind) && avail.n > 0) { p.dipped.push(card.id); avail.n--; }
  p.tableau.push(card);
}

/** Deal a fresh round from the deck (one shuffled deck serves all 3
 *  rounds; leftovers are ignored at game end, per the rulebook). */

/** Bot names (Vietnamese first names — the UI badges them BOT). */
export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

/** Monotonic suffix so two bots added in the same millisecond (or with
 *  a seeded rng in tests) can never share an id. */
let botSeq = 0;

/** Add an engine-side bot to the lobby (host only). Returns the bot, or
 *  null when the room is full. Bots are always "connected" and count
 *  toward the minimum player count, so a table can start short-handed. */
export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, isBot: true,
    hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0,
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
export function startRound(s: GameState, rng: () => number = Math.random): void {
  const n = dealCount(s.players.length);
  for (const p of s.players) {
    p.hand = [];
    p.tableau = [];
    p.dipped = [];
    for (let i = 0; i < n; i++) { const c = s.deck.pop(); if (c) p.hand.push(c); }
  }
  s.picks = {};
  s.turnCount = 1;
  s.phase = 'playing';
  s.pickEndsAt = s.config.pickSeconds > 0 ? Date.now() + s.config.pickSeconds * 1000 : null;
  feed(s, '', 'round-start', undefined, s.round);
}

/** Start a whole new game (round 1, scores and puddings reset). */
export function startGame(s: GameState, rng: () => number = Math.random): void {
  s.deck = shuffle(buildDeck(), rng);
  s.round = 1;
  s.roundScores = [];
  s.puddingScores = {};
  s.winners = null;
  for (const p of s.players) { p.score = 0; p.puddings = []; }
  feed(s, '', 'start');
  startRound(s, rng);
}

/** Pass direction this round: left, except round 2 passes right when
 *  the official "Pass Both Ways" variant is on. */
export function passDirection(s: GameState): 'left' | 'right' {
  return s.round === 2 && s.config.passRightRound2 ? 'right' : 'left';
}

/* ---------- picking ---------- */

export function canPick(s: GameState, player: Player): boolean {
  return s.phase === 'playing' && !s.picks[player.id] && player.hand.length > 0;
}

/** Record one player's pick for this turn. A chopsticks pick takes 2
 *  cards and needs a chopsticks card already in front of the player
 *  and at least 2 cards in hand. Returns whether it landed. */
export function pickCards(s: GameState, player: Player, cardIds: string[], useChopsticks: boolean, rng: () => number = Math.random): boolean {
  if (!canPick(s, player)) return false;
  if (useChopsticks) {
    if (cardIds.length !== 2 || !hasChopsticks(player) || player.hand.length < 2) return false;
  } else if (cardIds.length !== 1) {
    return false;
  }
  if (new Set(cardIds).size !== cardIds.length) return false;
  for (const id of cardIds) if (!player.hand.some(c => c.id === id)) return false;
  s.picks[player.id] = { cardIds: [...cardIds], useChopsticks };
  if (useChopsticks) feed(s, player.id, 'chopsticks');
  maybeResolve(s, rng);
  return true;
}

/** The turn resolves as soon as every CONNECTED player has picked —
 *  a disconnected player never holds the table: they get a random card
 *  at resolve time. */
export function maybeResolve(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing') return;
  const waiting = s.players.filter(p => !s.picks[p.id] && p.connected);
  if (waiting.length === 0) resolvePickPhase(s, rng);
}

/** Give every player who has not picked a random card (timeout /
 *  disconnected), then reveal and pass. */
export function autoPick(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing') return;
  for (const p of s.players) {
    if (s.picks[p.id] || !p.hand.length) continue;
    const card = p.hand[Math.floor(rng() * p.hand.length)];
    s.picks[p.id] = { cardIds: [card.id], useChopsticks: false };
  }
  resolvePickPhase(s, rng);
}

/** Reveal all picks, pass the remaining hands, auto-place a final
 *  1-card hand, and either start the next pick turn or score the
 *  round. */
export function resolvePickPhase(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing') return;
  // Fill any missing pick (disconnected players) with a random card.
  for (const p of s.players) {
    if (s.picks[p.id] || !p.hand.length) continue;
    const card = p.hand[Math.floor(rng() * p.hand.length)];
    s.picks[p.id] = { cardIds: [card.id], useChopsticks: false };
  }
  // Reveal: remove picked cards from hands, place them face-up.
  for (const p of s.players) {
    const pick = s.picks[p.id];
    if (!pick) continue;
    const avail = { n: unusedWasabi(p) };
    for (const id of pick.cardIds) {
      const idx = p.hand.findIndex(c => c.id === id);
      if (idx < 0) continue;
      const [card] = p.hand.splice(idx, 1);
      placeCard(p, card, avail);
    }
    // A used chopsticks card returns to the hand before passing, so it
    // is passed on and someone else may draft it.
    if (pick.useChopsticks) {
      const ci = p.tableau.findIndex(c => c.kind === 'chopsticks');
      if (ci >= 0) { const [c] = p.tableau.splice(ci, 1); p.hand.push(c); }
    }
  }
  // Pass the remaining hands (hands stay in lockstep: every pass moves
  // exactly handSize − 1 cards).
  const dir = passDirection(s);
  const hands = s.players.map(p => p.hand);
  const n = s.players.length;
  for (let i = 0; i < n; i++) {
    const from = dir === 'left' ? (i + 1) % n : (i - 1 + n) % n;
    s.players[i].hand = hands[from];
  }
  s.picks = {};
  // The final remaining card of each hand is placed face-up at once.
  const done = s.players.every(p => p.hand.length <= 1);
  if (done) {
    for (const p of s.players) {
      if (p.hand.length === 1) {
        const avail = { n: unusedWasabi(p) };
        placeCard(p, p.hand[0], avail);
        p.hand = [];
      }
    }
    endRound(s);
    return;
  }
  s.turnCount++;
  s.pickEndsAt = s.config.pickSeconds > 0 ? Date.now() + s.config.pickSeconds * 1000 : null;
}

/* ---------- scoring ---------- */

/** Score one player's round tableau (puddings excluded — they score at
 *  game end). `maki` needs the whole table, so it is filled in by
 *  scoreRound. */
export function scoreTableau(p: Player): Omit<RoundBreakdown, 'maki' | 'total'> {
  let tempura = 0, sashimi = 0, dumpling = 0, nigiri = 0;
  for (const c of p.tableau) {
    if (c.kind === 'tempura') tempura++;
    else if (c.kind === 'sashimi') sashimi++;
    else if (c.kind === 'dumpling') dumpling++;
    else if (isNigiri(c.kind)) nigiri += nigiriValue(c.kind) * (p.dipped.includes(c.id) ? 3 : 1);
  }
  return {
    tempura: Math.floor(tempura / 2) * 5,
    sashimi: Math.floor(sashimi / 3) * 10,
    dumpling: DUMPLING_POINTS[Math.min(dumpling, 5)],
    nigiri,
  };
}

/** Maki points for the whole table: most icons 6, second most 3,
 *  ties split evenly (remainder ignored), no second place when the
 *  most is tied, and a player needs at least 1 maki card to count. */
export function scoreMaki(players: Player[]): Record<string, number> {
  const icons = new Map<string, number>();
  for (const p of players) {
    const n = p.tableau.reduce((a, c) => a + makiIcons(c.kind), 0);
    if (n > 0) icons.set(p.id, n);
  }
  const out: Record<string, number> = {};
  if (!icons.size) return out;
  const max = Math.max(...icons.values());
  const first = [...icons.entries()].filter(([, v]) => v === max).map(([id]) => id);
  for (const id of first) out[id] = Math.floor(6 / first.length);
  if (first.length === 1) {
    const rest = [...icons.entries()].filter(([, v]) => v < max);
    if (rest.length) {
      const second = Math.max(...rest.map(([, v]) => v));
      const tied = rest.filter(([, v]) => v === second).map(([id]) => id);
      for (const id of tied) out[id] = Math.floor(3 / tied.length);
    }
  }
  return out;
}

export function scoreRound(s: GameState): RoundScore {
  const maki = scoreMaki(s.players);
  const per: Record<string, RoundBreakdown> = {};
  for (const p of s.players) {
    const t = scoreTableau(p);
    const total = (maki[p.id] ?? 0) + t.tempura + t.sashimi + t.dumpling + t.nigiri;
    per[p.id] = { maki: maki[p.id] ?? 0, ...t, total };
  }
  return { round: s.round, per };
}

/** Pudding points at game end: most +6, fewest −6 (ties split,
 *  remainder ignored; all equal → nothing; 2-player → no least
 *  penalty). */
export function scorePuddings(players: Player[]): Record<string, number> {
  const counts = players.map(p => p.puddings.length);
  const max = Math.max(...counts);
  const min = Math.min(...counts);
  const out: Record<string, number> = {};
  if (max === min) return out;
  const most = players.filter(p => p.puddings.length === max);
  for (const p of most) out[p.id] = Math.floor(6 / most.length);
  if (players.length > 2) {
    const least = players.filter(p => p.puddings.length === min);
    for (const p of least) out[p.id] = (out[p.id] ?? 0) - Math.floor(6 / least.length);
  }
  return out;
}

/** Score the round, then show the breakdown — including after round 3.
 *  The final round used to jump straight to the results screen, so its
 *  breakdown was never shown (v57 M4). Puddings / winners are only
 *  decided when the host advances from the round-3 breakdown. */
function endRound(s: GameState): void {
  const rs = scoreRound(s);
  s.roundScores.push(rs);
  for (const p of s.players) p.score += rs.per[p.id]?.total ?? 0;
  feed(s, '', 'round-scored', undefined, s.round);
  s.phase = 'roundEnd';
  s.pickEndsAt = null;
}

/** Advance from the round-end breakdown: deal the next round, or — after
 *  round 3 — score puddings and finish the game. Returns false unless
 *  the state was actually waiting at a round end. */
export function advanceAfterRoundEnd(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'roundEnd') return false;
  if (s.round >= ROUNDS) { finishGame(s); return true; }
  s.round++;
  startRound(s, rng);
  return true;
}

function finishGame(s: GameState): void {
  s.puddingScores = scorePuddings(s.players);
  for (const p of s.players) p.score += s.puddingScores[p.id] ?? 0;
  const top = Math.max(...s.players.map(p => p.score));
  let leaders = s.players.filter(p => p.score === top);
  if (leaders.length > 1) {
    const mostPud = Math.max(...leaders.map(p => p.puddings.length));
    leaders = leaders.filter(p => p.puddings.length === mostPud);
  }
  s.winners = leaders.map(p => p.id);
  for (const id of s.winners) {
    const w = byId(s, id);
    if (w) w.wins++;
  }
  s.phase = 'results';
  s.pickEndsAt = null;
  feed(s, s.winners[0] ?? '', 'win');
}

/* ---------- state views ---------- */

export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, round: s.round, config: s.config,
    turnCount: s.turnCount, pickEndsAt: s.pickEndsAt,
    passDirection: passDirection(s),
    picksMade: Object.keys(s.picks),
    deckCount: s.deck.length,
    roundScores: s.roundScores,
    puddingScores: s.puddingScores,
    winners: s.winners,
    feed: s.feed.slice(-20),
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost, connected: p.connected,
      isBot: !!p.isBot,
      handCount: p.hand.length,
      tableau: p.tableau, dipped: p.dipped,
      puddingCount: p.puddings.length,
      score: p.score, wins: p.wins,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    myHand: me.hand,
    myPick: s.picks[me.id] ?? null,
    hasChopsticks: hasChopsticks(me),
  };
}
