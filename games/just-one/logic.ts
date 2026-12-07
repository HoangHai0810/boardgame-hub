// Just One — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/just-one/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Just One, Repos Production 2018 (Ludovic Roudy & Bruno Sautter),
// rulebook JO-EN02 (2025), 3–7 players, fully cooperative: one shared
// score. A game uses a deck of 13 cards; each card has 5 numbered
// words. Each round: the guesser draws the top card without looking,
// holds it facing everyone else, and picks a number 1–5 — that word
// is the Mystery Word. Everyone else secretly writes ONE clue word
// (3–4 players: TWO different clues each). The guesser closes their
// eyes while the table compares clues: identical clues (including
// same-family / singular-plural / misspelling variants) and invalid
// clues are cancelled. If every clue is cancelled, the card is lost
// and the round ends at once. Otherwise the guesser opens their eyes
// and gets exactly ONE guess, or passes. Correct: the card is won (+1).
// Wrong: this card AND the top card of the deck are lost (if the deck
// is empty, a previously won card is removed instead, if possible).
// Pass: only this card is lost. The game ends when the deck is empty;
// the score is the number of won cards (13 = perfect).
// The engine enforces the machine-checkable part (clue = / containing
// the Mystery Word; duplicate cancellation on verbatim or
// diacritic-stripped match); the spirit rules live in "Cách chơi".
// The 400-word banks (VI + EN) are the Codenames banks, reused.
import { WORDS_VI, WORDS_EN, wordsConflict, stripDiacritics, syllables } from '../codenames/logic';
export { WORDS_VI, WORDS_EN, wordsConflict };

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'pick' | 'clue' | 'compare' | 'guess';
/** Clue slots per writer: 2 at 3–4 players (rulebook variant), else 1. */
export type WordLang = 'vi' | 'en';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 7;
export const DECK_SIZE = 13;
export const WORDS_PER_CARD = 5;
export const CLUE_MAX_LEN = 30;
/** How long the compare (shatter) phase shows before the guess. */
export const COMPARE_MS = 2600;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
  wordLang: WordLang;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0, wordLang: 'vi' };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface Clue { by: string; text: string; slot: number; cancelled: boolean }
export type Outcome = 'correct' | 'wrong' | 'pass' | 'allCancelled';
export interface RoundRecord {
  guesserId: string;
  guesserName: string;
  mysteryWord: string;
  /** Surviving clues only — cancelled clues never leave the table. */
  clues: { text: string; by: string }[];
  outcome: Outcome;
  scoreAfter: number;
}
export interface WonCard { words: string[]; mysteryIndex: number }

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  /** The 13-card deck (each card = 5 words); the current card is dealt
   *  out of it at the start of a round. SECRET words — never public. */
  deck: string[][];
  /** SECRET — the card in play (5 words). Only in privateState, never
   *  for the guesser. */
  currentCard: string[] | null;
  /** 0–4 once the guesser picked a number; null during 'pick'. The
   *  number itself is public (the guesser announces it); the word is
   *  secret from the guesser. */
  mysteryIndex: number | null;
  guesserId: string | null;
  clues: Clue[];
  /** Clues per writer for the CURRENT round (2 at 3–4 players, else 1)
   *  — fixed when the round is dealt, so a disconnect mid-round cannot
   *  change how many clues a writer owes. */
  slotsThisRound: number;
  won: WonCard[];
  lostCount: number;
  rounds: RoundRecord[];
  /** The round currently being recorded (null outside a round). */
  currentRound: RoundRecord | null;
  stage: Stage | null;
  /** True once a game has been played (drives the first-guesser rule). */
  played: boolean;
  lastGuesserId: string | null;
  turnEndsAt: number | null;
  compareEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], deck: [], currentCard: null, mysteryIndex: null,
    guesserId: null, clues: [], slotsThisRound: 1, won: [], lostCount: 0, rounds: [],
    currentRound: null, stage: null, played: false, lastGuesserId: null,
    turnEndsAt: null, compareEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
/** Writers = everyone except the guesser. */
const writers = (s: GameState) => connectedPlayers(s).filter(p => p.id !== s.guesserId);
const slotsPerWriter = (s: GameState) => (s.phase === 'playing' ? s.slotsThisRound : (connectedPlayers(s).length <= 4 ? 2 : 1));

/* ---------- word-bank helpers ---------- */

/** Draw the 13-card deck: 65 distinct words, never two
 *  syllable-conflicting words on the same card (a card with both "cá"
 *  and "cá sấu" would make the 1–5 pick ambiguous). */
export function drawDeck(rng: () => number, lang: WordLang): string[][] {
  const bank = shuffle([...(lang === 'vi' ? WORDS_VI : WORDS_EN)], rng);
  const used = new Set<string>();
  const deck: string[][] = [];
  let i = 0;
  while (deck.length < DECK_SIZE) {
    const card: string[] = [];
    while (card.length < WORDS_PER_CARD && i < bank.length) {
      const w = bank[i++];
      if (used.has(w)) continue;
      if (card.some(p => wordsConflict(p, w))) continue;
      card.push(w);
      used.add(w);
    }
    if (card.length < WORDS_PER_CARD) break; // bank exhausted (cannot happen with 400 words)
    deck.push(card);
  }
  return deck;
}

/** Normalised clue text for duplicate detection: lowercase, trimmed,
 *  collapsed spaces, diacritics stripped ("Mưa" = "mưa" = "mua" when
 *  typed without diacritics — the rulebook cancels spelling variants). */
export function normClue(text: string): string {
  return stripDiacritics(text).trim().replace(/\s+/g, ' ');
}

/** Rulebook score scale (JO-EN02): 13 perfect, 12 almost champions,
 *  11 very good, 9–10 good, 7–8 average, 4–6 not bad, 0–3 eek. */
export function scoreRating(score: number): 'perfect' | 'impressive' | 'veryGood' | 'good' | 'average' | 'notBad' | 'eek' {
  if (score >= 13) return 'perfect';
  if (score === 12) return 'impressive';
  if (score === 11) return 'veryGood';
  if (score >= 9) return 'good';
  if (score >= 7) return 'average';
  if (score >= 4) return 'notBad';
  return 'eek';
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Can the game start? 3–7 players, all connected. */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

/** The next guesser: the player to the left = the next connected
 *  player after the current guesser in seat order (circular). */
export function nextGuesserId(s: GameState): string | null {
  const n = s.players.length;
  if (!n) return null;
  const cur = s.players.findIndex(p => p.id === s.guesserId);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(cur + k) % n];
    if (p.connected) return p.id;
  }
  return null;
}

function dealRound(s: GameState): void {
  s.currentCard = s.deck.shift() ?? null;
  s.mysteryIndex = null;
  s.clues = [];
  s.slotsThisRound = connectedPlayers(s).length <= 4 ? 2 : 1;
  s.currentRound = null;
  s.compareEndsAt = null;
  s.stage = 'pick';
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  s.deck = drawDeck(rng, s.config.wordLang);
  s.won = [];
  s.lostCount = 0;
  s.rounds = [];
  s.played = true;
  // First guesser: random on the first game, the player to the left of
  // the last guesser on a replay.
  if (s.lastGuesserId && byId(s, s.lastGuesserId)?.connected) {
    s.guesserId = s.lastGuesserId;
    s.guesserId = nextGuesserId(s); // the player to their left
  } else {
    const ps = connectedPlayers(s);
    s.guesserId = ps[Math.floor(rng() * ps.length)].id;
  }
  s.phase = 'playing';
  dealRound(s);
}

function endGame(s: GameState): void {
  s.phase = 'results';
  s.stage = null;
  s.turnEndsAt = null;
  s.compareEndsAt = null;
}

/** Close the current round with an outcome, then deal the next card or
 *  end the game when the deck is empty. */
function endRound(s: GameState, outcome: Outcome): void {
  const mysteryWord = s.currentCard && s.mysteryIndex !== null ? s.currentCard[s.mysteryIndex] : '';
  if (s.currentRound) {
    s.currentRound.outcome = outcome;
    s.currentRound.scoreAfter = s.won.length;
    s.rounds.push(s.currentRound);
    s.currentRound = null;
  }
  s.lastGuesserId = s.guesserId;
  if (s.deck.length === 0) { endGame(s); return; }
  s.guesserId = nextGuesserId(s);
  dealRound(s);
}

/* ---------- clue legality ---------- */

/** Machine-checkable clue legality. A clue may not be (or contain) the
 *  Mystery Word. Accented comparison: a clue typed with diacritics
 *  keeps them ("chợ" is a different word from "chó"); a clue typed
 *  with NO diacritics at all cannot express intent, so it is compared
 *  stripped ("cho" is blocked by the Mystery Word "chó" or "chợ").
 *  A writer's two clues (3–4 player format) must differ. */
export function clueError(s: GameState, player: Player, text: string, slot: number): 'empty' | 'tooLong' | 'mystery' | 'duplicate' | null {
  const t = text.trim();
  if (!t) return 'empty';
  if (t.length > CLUE_MAX_LEN) return 'tooLong';
  if (s.currentCard && s.mysteryIndex !== null) {
    const mystery = s.currentCard[s.mysteryIndex];
    const tokens = syllables(t);
    const undiacriticed = /^[a-z0-9\s]+$/i.test(t);
    const cTokens = undiacriticed ? tokens.map(stripDiacritics) : tokens;
    const mTokens = syllables(mystery);
    const bTokens = undiacriticed ? mTokens.map(stripDiacritics) : mTokens;
    const contains = (a: string[], b: string[]) => a.every(x => b.includes(x));
    if (contains(cTokens, bTokens) || contains(bTokens, cTokens)) return 'mystery';
  }
  // Same writer's other slot must hold a different clue.
  const norm = normClue(t);
  if (s.clues.some(c => c.by === player.id && c.slot !== slot && normClue(c.text) === norm)) return 'duplicate';
  return null;
}

/** The guesser picks a number 1–5 — the word at that number is the
 *  Mystery Word. Opens the clue-writing stage. */
export function pickNumber(s: GameState, player: Player, n: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'pick') return false;
  if (player.id !== s.guesserId) return false;
  if (!Number.isInteger(n) || n < 1 || n > WORDS_PER_CARD) return false;
  s.mysteryIndex = n - 1;
  s.clues = [];
  const g = byId(s, s.guesserId);
  s.currentRound = {
    guesserId: s.guesserId!, guesserName: g?.name ?? '',
    mysteryWord: s.currentCard![n - 1], clues: [], outcome: 'pass', scoreAfter: 0,
  };
  s.stage = 'clue';
  armClock(s);
  return true;
}

/** Has every connected writer submitted all of their slots? */
export function allCluesIn(s: GameState): boolean {
  const slots = slotsPerWriter(s);
  return writers(s).every(w => s.clues.filter(c => c.by === w.id).length >= slots);
}

/** Writers who have submitted all their slots (public: the table sees
 *  whose easel is down). */
export function submittedWriters(s: GameState): string[] {
  const slots = slotsPerWriter(s);
  return writers(s).filter(w => s.clues.filter(c => c.by === w.id).length >= slots).map(w => w.id);
}

/** A writer submits one clue (slot 0, or slot 1 in the 3–4 player
 *  format). When the last clue lands, the compare phase runs. */
export function submitClue(s: GameState, player: Player, text: string, slot: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'clue') return false;
  if (player.id === s.guesserId) return false;
  const slots = slotsPerWriter(s);
  if (!Number.isInteger(slot) || slot < 0 || slot >= slots) return false;
  if (s.clues.some(c => c.by === player.id && c.slot === slot)) return false;
  if (clueError(s, player, text, slot)) return false;
  s.clues.push({ by: player.id, text: text.trim(), slot, cancelled: false });
  if (allCluesIn(s)) runCompare(s);
  return true;
}

/** Cancel duplicate clues (verbatim or diacritic-stripped match — every
 *  copy in a matching group is cancelled, per the rulebook), then open
 *  the compare phase. The guesser keeps their eyes closed until the
 *  host advances the phase. */
export function runCompare(s: GameState): void {
  const groups = new Map<string, Clue[]>();
  for (const c of s.clues) {
    const k = normClue(c.text);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(c);
  }
  for (const g of groups.values()) if (g.length > 1) g.forEach(c => { c.cancelled = true; });
  s.stage = 'compare';
  s.turnEndsAt = null;
  s.compareEndsAt = Date.now() + COMPARE_MS;
}

/** The compare effect is over: every clue cancelled → the card is lost
 *  and the round ends at once; otherwise the guesser opens their eyes. */
export function advanceCompare(s: GameState): void {
  if (s.phase !== 'playing' || s.stage !== 'compare') return;
  s.compareEndsAt = null;
  const surviving = s.clues.filter(c => !c.cancelled);
  if (surviving.length === 0) {
    s.lostCount += 1;
    if (s.currentRound) s.currentRound.clues = [];
    endRound(s, 'allCancelled');
    return;
  }
  if (s.currentRound) {
    s.currentRound.clues = surviving.map(c => ({ text: c.text, by: c.by }));
  }
  s.stage = 'guess';
  armClock(s);
}

/** The guesser's single guess (or pass). Match is accent-aware: an
 *  answer typed with diacritics must match with diacritics; a fully
 *  undiacriticed answer matches stripped ("cho" guesses "chó"). */
export function answersMatch(mystery: string, answer: string): boolean {
  const a = answer.trim().replace(/\s+/g, ' ');
  if (!a) return false;
  const undiacriticed = /^[a-z0-9\s]+$/i.test(a);
  return undiacriticed
    ? stripDiacritics(a) === stripDiacritics(mystery)
    : a.toLowerCase() === mystery.toLowerCase();
}

/** The guesser guesses once. Returns the outcome, or null when the
 *  guess was rejected. */
export function guess(s: GameState, player: Player, answer: string): Outcome | null {
  if (s.phase !== 'playing' || s.stage !== 'guess') return null;
  if (player.id !== s.guesserId) return null;
  if (!s.currentCard || s.mysteryIndex === null) return null;
  const mystery = s.currentCard[s.mysteryIndex];
  if (answersMatch(mystery, answer)) {
    s.won.push({ words: [...s.currentCard], mysteryIndex: s.mysteryIndex });
    endRound(s, 'correct');
    return 'correct';
  }
  // Wrong: this card AND the top card of the deck are lost. If the deck
  // is empty, a previously won card is removed instead, if possible.
  s.lostCount += 1;
  if (s.deck.length > 0) { s.deck.shift(); s.lostCount += 1; }
  else if (s.won.length > 0) { s.won.pop(); s.lostCount += 1; }
  endRound(s, 'wrong');
  return 'wrong';
}

/** The guesser passes — only this card is lost. */
export function pass(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  if (player.id !== s.guesserId) return false;
  s.lostCount += 1;
  endRound(s, 'pass');
  return true;
}

/** The guesser left mid-round: the round is lost like a pass (only
 *  this card), and play rotates to the next player. */
export function abandonRound(s: GameState): void {
  if (s.phase !== 'playing' || !s.stage) return;
  s.lostCount += 1;
  if (s.currentRound) s.currentRound.clues = [];
  endRound(s, 'pass');
}

/** Timer / disconnect defaults (never a silent skip, never a stuck
 *  table): a forgotten number pick picks a random number; a forgotten
 *  clue leaves that writer's slot empty (the round compares what is
 *  there — no clues at all loses the card); a forgotten guess passes. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.stage) return;
  if (s.stage === 'pick') {
    pickNumber(s, { id: s.guesserId! } as Player, 1 + Math.floor(rng() * WORDS_PER_CARD));
    return;
  }
  if (s.stage === 'clue') {
    if (s.clues.length === 0) {
      s.lostCount += 1;
      if (s.currentRound) s.currentRound.clues = [];
      endRound(s, 'allCancelled');
    } else {
      runCompare(s);
    }
    return;
  }
  if (s.stage === 'compare') { advanceCompare(s); return; }
  // guess stage: pass.
  if (s.guesserId) pass(s, { id: s.guesserId } as Player);
}

/* ---------- state views ---------- */

/** Public state: NEVER carries the current card's words, the Mystery
 *  Word, cancelled clues, or clues during the compare phase (the
 *  guesser has their eyes closed). Surviving clues become public only
 *  when the guesser opens their eyes (stage 'guess'). Past rounds show
 *  their Mystery Word only when won — or after the game ends. */
export function publicState(s: GameState) {
  const surviving = s.stage === 'guess' ? s.clues.filter(c => !c.cancelled) : [];
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    guesserId: s.guesserId,
    guesserName: byId(s, s.guesserId)?.name ?? null,
    mysteryIndex: s.mysteryIndex,
    deckCount: s.deck.length,
    wonCount: s.won.length,
    /** Won cards are face-up on the table: their Mystery Words are public. */
    wonCards: s.won.map(w => w.words[w.mysteryIndex]),
    lostCount: s.lostCount,
    score: s.won.length,
    roundNo: s.rounds.length + 1,
    slotsPerWriter: slotsPerWriter(s),
    cluesSubmitted: s.clues.length,
    submittedBy: submittedWriters(s),
    survivingClues: surviving.map(c => ({ text: c.text, by: c.by })),
    rounds: s.rounds.map(r => ({
      guesserId: r.guesserId, guesserName: r.guesserName,
      mysteryWord: (r.outcome === 'correct' || s.phase === 'results') ? r.mysteryWord : null,
      clues: r.clues, outcome: r.outcome, scoreAfter: r.scoreAfter,
    })),
    rating: s.phase === 'results' ? scoreRating(s.won.length) : null,
    turnEndsAt: s.turnEndsAt, compareEndsAt: s.compareEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  const iAmGuesser = me.id === s.guesserId;
  return {
    isGuesser: iAmGuesser,
    /** The 5 card words — everyone except the guesser, from the pick
     *  stage on (the card faces the table). */
    cardWords: !iAmGuesser && s.currentCard ? [...s.currentCard] : null,
    /** The Mystery Word — everyone except the guesser, once picked. */
    mysteryWord: !iAmGuesser && s.currentCard && s.mysteryIndex !== null
      ? s.currentCard[s.mysteryIndex] : null,
    /** My own submitted clues (so I see what I wrote). */
    myClues: s.clues.filter(c => c.by === me.id).map(c => ({ text: c.text, slot: c.slot })),
    /** All clues with their cancelled flags — everyone except the
     *  guesser, only for the CURRENT round during compare/guess (past
     *  rounds' cancelled clues are wiped with the easels). */
    allClues: !iAmGuesser && (s.stage === 'compare' || s.stage === 'guess')
      ? s.clues.map(c => ({ text: c.text, by: c.by, cancelled: c.cancelled })) : null,
  };
}
