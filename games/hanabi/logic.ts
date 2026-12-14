// Hanabi — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/hanabi/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Hanabi (Antoine Bauza, R&R Games 2010, Spiel des Jahres 2013).
// Rules re-verified 2026-12-13 against the official R&R Games rulebook
// (Hanabi Deluxe II, 2019 PDF) and cross-checked with BoardGameGeek,
// the ABACUSSPIELE English rules, boardgamemate, theboardgamedb and
// officialgamerules — all agree. 2–5 players, fully cooperative, one
// shared score. Deck: 50 cards — 5 colours × (three 1s, two 2s, two 3s,
// two 4s, one 5). Hand: 5 cards at 2–3 players, 4 cards at 4–5 players.
// 8 clue tokens, 3 fuse tokens (the 4th physical token is the explosion
// marker, not a 4th life). On your turn do exactly one of: give a clue
// (costs 1 clue token; name one colour OR one number for ONE other
// player; must point to ALL matching cards in their hand; never a
// zero-card clue, never about yourself, never at 0 tokens), discard a
// card (regains 1 clue token — ILLEGAL at 8 tokens), or play a card
// (must be the next number of its colour's firework: 1 first, then
// 2–3–4–5; a misplay discards the card and spends 1 fuse; playing a 5
// completes a firework and regains 1 clue token, lost at 8). After
// playing or discarding, draw a replacement — except in the final round.
// The game ends: 3rd fuse spent (immediate loss, score 0 by convention
// — the rulebook gives no number for a lost game); all 5 fireworks
// complete (immediate win, 25); or the deck runs out (each player,
// including the one who drew the last card, gets exactly one more turn,
// no draws in the final round). Score = sum of the top card of each of
// the 5 colour stacks (0 for an unstarted colour), max 25.
// The multicolour/rainbow variants are NOT in v1.

export type Phase = 'lobby' | 'playing' | 'results';
export type Color = 'white' | 'red' | 'blue' | 'yellow' | 'green';
export const COLORS: Color[] = ['red', 'yellow', 'green', 'blue', 'white'];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;
export const DECK_SIZE = 50;
export const CLUE_TOKENS_MAX = 8;
export const FUSE_TOKENS_MAX = 3;
export const PERFECT_SCORE = 25;

export const handSizeFor = (n: number): number => (n <= 3 ? 5 : 4);

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 60 };

export interface Card { color: Color; number: number }

/** What a player has been told about one slot of their own hand —
 *  public information (everyone heard the clue). A new card starts
 *  with no marks. */
export interface Mark { color?: Color; number?: number }

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  hand: Card[];
  /** Marks parallel to `hand` — what this player has been told. */
  marks: Mark[];
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type ActionKind = 'play' | 'discard' | 'clue' | 'pass';
export interface LastAction {
  kind: ActionKind;
  playerId: string;
  playerName: string;
  /** The card played/discarded (public once played — everyone sees it). */
  card?: Card;
  /** Play result: true = landed on its firework, false = misplay. */
  success?: boolean;
  clue?: { targetId: string; targetName: string; kind: 'color' | 'number'; value: Color | number };
  turnNo: number;
}

export interface RoundRecord {
  turn: number;
  playerId: string;
  playerName: string;
  kind: ActionKind;
  card?: Card;
  success?: boolean;
  clue?: { targetId: string; targetName: string; kind: 'color' | 'number'; value: Color | number };
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  deck: Card[];
  /** Top card of each colour's firework (0 = not started). */
  stacks: Record<Color, number>;
  /** Discarded cards, in order (face-up pile, inspectable). */
  discards: Card[];
  clueTokens: number;
  /** Fuses spent (0–3). */
  fuseTokens: number;
  turnId: string | null;
  turnNo: number;
  /** null until the deck runs out, then the number of turns left in
   *  the final round (one more turn per player, including the player
   *  who drew the last card). */
  finalTurnsLeft: number | null;
  score: number;
  /** Lost by spending the 3rd fuse. */
  lost: boolean;
  winnerIds: string[];
  lastAction: LastAction | null;
  rounds: RoundRecord[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], deck: [],
    stacks: { white: 0, red: 0, blue: 0, yellow: 0, green: 0 },
    discards: [], clueTokens: CLUE_TOKENS_MAX, fuseTokens: 0,
    turnId: null, turnNo: 0, finalTurnsLeft: null,
    score: 0, lost: false, winnerIds: [], lastAction: null,
    rounds: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** The full 50-card deck: per colour three 1s, two 2s, two 3s, two 4s,
 *  one 5. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const color of COLORS) {
    for (const [n, count] of [[1, 3], [2, 2], [3, 2], [4, 2], [5, 1]] as const) {
      for (let i = 0; i < count; i++) deck.push({ color, number: n });
    }
  }
  return deck;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
/** Everyone at the table takes turns (no eliminations). */
export const activePlayers = (s: GameState) => s.players.filter(p => p.connected);

/** Can the game start? 2–5 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Score = sum of the top card of each colour stack. */
export function computeScore(s: GameState): number {
  return COLORS.reduce((sum, c) => sum + s.stacks[c], 0);
}

/** Rulebook scoring band, 0–5: ≤5, 6–10, 11–15, 16–20, 21–24, 25. */
export function scoreBand(score: number): number {
  if (score <= 5) return 0;
  if (score <= 10) return 1;
  if (score <= 15) return 2;
  if (score <= 20) return 3;
  if (score <= 24) return 4;
  return 5;
}

/** Is this card the next one its colour's firework needs? */
export function isPlayable(s: GameState, card: Card): boolean {
  return s.stacks[card.color] === card.number - 1;
}

function endGameWin(s: GameState): void {
  s.score = PERFECT_SCORE;
  s.winnerIds = s.players.map(p => p.id);
  s.phase = 'results';
  s.turnId = null;
  s.turnEndsAt = null;
}

function endGameLost(s: GameState): void {
  // A fuse loss scores 0 by convention — the rulebook gives no number
  // for a lost game, so the stack sum is never presented as its score.
  s.score = 0;
  s.lost = true;
  s.winnerIds = [];
  s.phase = 'results';
  s.turnId = null;
  s.turnEndsAt = null;
}

function endGameScored(s: GameState): void {
  s.score = computeScore(s);
  s.winnerIds = s.players.map(p => p.id);
  s.phase = 'results';
  s.turnId = null;
  s.turnEndsAt = null;
}

function record(s: GameState, player: Player, kind: ActionKind, extra?: Partial<LastAction>): void {
  const a: LastAction = { kind, playerId: player.id, playerName: player.name, turnNo: s.turnNo, ...extra };
  s.lastAction = a;
  s.rounds.push({
    turn: s.turnNo, playerId: player.id, playerName: player.name, kind,
    card: a.card ? { ...a.card } : undefined, success: a.success, clue: a.clue,
  });
}

/** Draw a replacement card after a play/discard. The draw that takes
 *  the last card opens the final round: every player, including the
 *  drawer, gets exactly one more turn. The count is set to players + 1
 *  because the opening turn's own endTurn consumes one — leaving
 *  exactly one more turn per player (the drawer goes last). Returns
 *  false when there was nothing to draw (final round — the deck is
 *  empty). */
function drawReplacement(s: GameState, player: Player): boolean {
  if (s.deck.length === 0) return false;
  const card = s.deck.pop()!;
  player.hand.push(card);
  player.marks.push({});
  if (s.deck.length === 0 && s.finalTurnsLeft === null) {
    s.finalTurnsLeft = s.players.length + 1;
  }
  return true;
}

function nextPlayer(s: GameState, from: Player): Player {
  // A disconnected player never holds the turn (Coup's rule): skip to
  // the next CONNECTED player in seat order. If nobody else is
  // connected (only bots remain, or a lone rejoining player), stay.
  const act = activePlayers(s);
  const i = act.findIndex(p => p.id === from.id);
  if (i < 0) return act[0] ?? from;
  for (let k = 1; k <= act.length; k++) {
    const p = act[(i + k) % act.length];
    if (p.connected) return p;
  }
  return from;
}

/** Advance to the next player's turn. In the final round the countdown
 *  ticks down and the game ends at 0. */
function endTurn(s: GameState, current: Player): void {
  if (s.phase !== 'playing') return;
  if (s.finalTurnsLeft !== null) {
    s.finalTurnsLeft -= 1;
    if (s.finalTurnsLeft <= 0) { endGameScored(s); return; }
  }
  s.turnId = nextPlayer(s, current).id;
  s.turnNo += 1;
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  const deck = shuffle(buildDeck(), rng);
  const handSize = handSizeFor(s.players.length);
  for (const p of s.players) {
    p.hand = deck.splice(0, handSize);
    p.marks = p.hand.map(() => ({}));
  }
  s.deck = deck;
  s.stacks = { white: 0, red: 0, blue: 0, yellow: 0, green: 0 };
  s.discards = [];
  s.clueTokens = CLUE_TOKENS_MAX;
  s.fuseTokens = 0;
  s.finalTurnsLeft = null;
  s.score = 0;
  s.lost = false;
  s.winnerIds = [];
  s.lastAction = null;
  s.rounds = [];
  s.turnNo = 1;
  // The rulebook's starter ("most colourful clothing") is not
  // implementable online: the first seat (the host) starts.
  s.turnId = s.players[0]?.id ?? null;
  s.phase = 'playing';
  armClock(s);
}

/* ---------- turn actions ---------- */

/** Give a clue: name one colour OR one number for ONE other player.
 *  Costs 1 clue token; must point to at least one card (no zero
 *  clues); every matching card in their hand is marked. */
export function giveClue(
  s: GameState, actor: Player, targetId: string,
  kind: 'color' | 'number', value: Color | number,
): boolean {
  if (s.phase !== 'playing' || s.turnId !== actor.id) return false;
  if (!actor.connected) return false;
  if (s.clueTokens <= 0) return false;
  const target = byId(s, targetId);
  if (!target || target.id === actor.id || !target.connected) return false;
  if (kind === 'color' && !COLORS.includes(value as Color)) return false;
  if (kind === 'number' && (typeof value !== 'number' || value < 1 || value > 5)) return false;
  const matches = target.hand
    .map((c, i) => (kind === 'color' ? c.color === value : c.number === value) ? i : -1)
    .filter(i => i >= 0);
  // A zero-card clue is illegal in the R&R rules.
  if (matches.length === 0) return false;
  s.clueTokens -= 1;
  for (const i of matches) {
    if (kind === 'color') target.marks[i] = { ...target.marks[i], color: value as Color };
    else target.marks[i] = { ...target.marks[i], number: value as number };
  }
  record(s, actor, 'clue', { clue: { targetId: target.id, targetName: target.name, kind, value } });
  endTurn(s, actor);
  return true;
}

/** Discard one card: illegal at 8 clue tokens (rulebook). The card
 *  goes to the face-up discard pile, 1 clue token returns, then draw. */
export function discardCard(s: GameState, player: Player, slot: number, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id) return false;
  if (!player.connected) return false;
  if (!Number.isInteger(slot) || slot < 0 || slot >= player.hand.length) return false;
  if (s.clueTokens >= CLUE_TOKENS_MAX) return false;
  const [card] = player.hand.splice(slot, 1);
  player.marks.splice(slot, 1);
  s.discards.push(card);
  s.clueTokens = Math.min(CLUE_TOKENS_MAX, s.clueTokens + 1);
  record(s, player, 'discard', { card: { ...card } });
  drawReplacement(s, player);
  endTurn(s, player);
  return true;
}

/** Play one card onto its colour's firework. A misplay discards the
 *  card and spends a fuse (3rd fuse = immediate loss, score 0). A 5
 *  completes a firework and regains a clue token (lost at 8). All 5
 *  fireworks complete = immediate win, 25. */
export function playCard(s: GameState, player: Player, slot: number, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id) return false;
  if (!player.connected) return false;
  if (!Number.isInteger(slot) || slot < 0 || slot >= player.hand.length) return false;
  const [card] = player.hand.splice(slot, 1);
  player.marks.splice(slot, 1);
  const ok = isPlayable(s, card);
  if (ok) {
    s.stacks[card.color] = card.number;
    if (card.number === 5) s.clueTokens = Math.min(CLUE_TOKENS_MAX, s.clueTokens + 1);
  } else {
    s.discards.push(card);
    s.fuseTokens += 1;
  }
  record(s, player, 'play', { card: { ...card }, success: ok });
  if (!ok && s.fuseTokens >= FUSE_TOKENS_MAX) { endGameLost(s); return true; }
  if (ok && COLORS.every(c => s.stacks[c] === 5)) { endGameWin(s); return true; }
  drawReplacement(s, player);
  endTurn(s, player);
  return true;
}

/** Pass a turn with no action. Only legal when the player has no
 *  cards left (final round) — the rulebook covers no such turn, so
 *  this is the digital convention for a cardless player with no clue
 *  to give (0 tokens): the turn simply advances. */
export function passTurn(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id) return false;
  if (player.hand.length !== 0) return false;
  record(s, player, 'pass');
  endTurn(s, player);
  return true;
}

/** Skip a disconnected player's turn (host engine calls this on
 *  disconnect): the turn passes to the next connected player at once,
 *  like Coup — a disconnected player never holds the table. In the
 *  final round the skip consumes their last turn. */
export function skipTurn(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id) return false;
  record(s, player, 'pass');
  endTurn(s, player);
  return true;
}

/** All legal clues for a player right now (the UI enables exactly
 *  these; the engine re-validates anyway). */
export function legalClues(s: GameState, actor: Player): { targetId: string; kind: 'color' | 'number'; value: Color | number }[] {
  if (s.phase !== 'playing' || s.turnId !== actor.id || s.clueTokens <= 0) return [];
  const out: { targetId: string; kind: 'color' | 'number'; value: Color | number }[] = [];
  for (const target of s.players) {
    if (target.id === actor.id || !target.connected) continue;
    for (const color of COLORS) {
      if (target.hand.some(c => c.color === color)) out.push({ targetId: target.id, kind: 'color', value: color });
    }
    for (let n = 1; n <= 5; n++) {
      if (target.hand.some(c => c.number === n)) out.push({ targetId: target.id, kind: 'number', value: n });
    }
  }
  return out;
}

/** Timer defaults for a CONNECTED turn player (never a silent skip,
 *  never a stuck table): discard the oldest unmarked card when
 *  discarding is legal; else give a random legal clue; else play the
 *  first card; a cardless player passes. A disconnected turn player
 *  is skipped outright (the host engine calls skipTurn on disconnect,
 *  and nextPlayer never hands the turn to a disconnected seat), so
 *  autoStep only ever acts for a connected player — the guard below
 *  is belt-and-braces for a disconnect racing the timer. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.turnId) return;
  const p = byId(s, s.turnId);
  if (!p) return;
  if (!p.connected) { skipTurn(s, p); return; }
  if (p.hand.length === 0) {
    const clues = legalClues(s, p);
    if (clues.length > 0) {
      const c = clues[Math.floor(rng() * clues.length)];
      giveClue(s, p, c.targetId, c.kind, c.value);
    } else {
      passTurn(s, p);
    }
    return;
  }
  if (s.clueTokens < CLUE_TOKENS_MAX) {
    // Oldest card with no marks first — never throw away a card the
    // table has told you about if an unmarked one exists.
    let slot = p.hand.findIndex((_, i) => !p.marks[i].color && !p.marks[i].number);
    if (slot < 0) slot = 0;
    if (discardCard(s, p, slot, rng)) return;
  }
  const clues = legalClues(s, p);
  if (clues.length > 0) {
    const c = clues[Math.floor(rng() * clues.length)];
    if (giveClue(s, p, c.targetId, c.kind, c.value)) return;
  }
  playCard(s, p, 0, rng);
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
    hand: [], marks: [],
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

/** Public state: NEVER carries any player's hand. Hands are per-viewer
 *  private information in Hanabi — your own hand is secret from YOU,
 *  everyone else's is public to them — so every hand travels only
 *  through privateState, for the right viewer. What IS public: the
 *  stacks, the discard pile, the tokens, the deck count, the turn, the
 *  final-round countdown, the score, and the clue marks (everyone heard
 *  every clue). */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    stacks: { ...s.stacks },
    discards: s.discards.map(c => ({ ...c })),
    clueTokens: s.clueTokens,
    fuseTokens: s.fuseTokens,
    deckCount: s.deck.length,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    turnNo: s.turnNo,
    finalTurnsLeft: s.finalTurnsLeft,
    score: s.score,
    lost: s.lost,
    lastAction: s.lastAction ? { ...s.lastAction, card: s.lastAction.card ? { ...s.lastAction.card } : undefined } : null,
    rounds: s.rounds.map(r => ({ ...r, card: r.card ? { ...r.card } : undefined })),
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length,
      /** The clue marks on this player's cards — public, everyone
       *  heard the clues. Never the cards themselves. */
      marks: p.marks.map(m => ({ ...m })),
    })),
  };
}

/** Private state for one viewer: everyone ELSE's hand (face-up to you)
 *  plus your own marks. Your own cards are never in here — in Hanabi
 *  you must not see them. */
export function privateState(s: GameState, me: Player) {
  const hands: Record<string, Card[]> = {};
  for (const p of s.players) {
    if (p.id !== me.id) hands[p.id] = p.hand.map(c => ({ ...c }));
  }
  return {
    hands,
    myMarks: me.marks.map(m => ({ ...m })),
    myHandCount: me.hand.length,
    canAct: s.phase === 'playing' && s.turnId === me.id,
  };
}
