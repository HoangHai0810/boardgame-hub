// Codenames — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/codenames/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Codenames, Czech Games Edition 2015 (Vlaada Chvátil), 4–10 players.
// Two teams (Red/Blue), each with exactly one Spymaster and the rest
// Operatives. 25 words in a 5×5 grid; a secret key only the two
// Spymasters see: starting team 9 words, other team 8, 7 innocent
// bystanders, 1 assassin. Each turn the Spymaster gives ONE clue =
// one word + one number; the team must guess at least one word and
// may guess up to number+1 ("plus one"; 0 and ∞ allow unlimited
// guesses while still correct). A correct guess continues the turn; a
// bystander or an opponent's word ends it at once; the assassin loses
// the game immediately. A team wins when it has no words left — even
// when the opponent guesses its last word — or when the opponent hits
// the assassin. A clue must be about meaning, not letters or grid
// position, and may not use any form of a word on the table or part of
// a compound word on the table until that word is covered. The engine
// enforces the machine-checkable part (exact / syllable containment,
// accent-aware); the spirit rules live in "Cách chơi".
// The 400-word banks (VI + EN) live in words.ts.
import { WORDS_VI, WORDS_EN } from './words';
export { WORDS_VI, WORDS_EN };

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'clue' | 'guess';
/** Team 0 = Red, team 1 = Blue. */
export type Team = 0 | 1;
export type KeyKind = 'red' | 'blue' | 'bystander' | 'assassin';
export type WordLang = 'vi' | 'en';

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;
export const MAX_TEAM = 5;
export const BOARD_SIZE = 25;
export const GRID = 5;
export const CLUE_MAX_LEN = 30;

export interface Config {
  turnSeconds: 30 | 60 | 90 | 0;
  wordLang: WordLang;
  rotateSpymaster: boolean;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0, wordLang: 'vi', rotateSpymaster: true };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  team: Team; isSpymaster: boolean; isBot?: boolean;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface GuessRec { word: string; kind: KeyKind }
export interface RoundRecord {
  team: Team;
  clueWord: string;
  /** null = ∞ (unlimited guesses while still correct). */
  clueNumber: number | null;
  guessed: GuessRec[];
}

export type FeedKind = 'clue' | 'guess' | 'turn' | 'win' | 'assassin';
export interface FeedEntry {
  kind: FeedKind;
  team?: Team;
  by?: string;
  word?: string;
  clueNumber?: number | null;
  winner?: Team | null;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  /** The 25 board words (public) — the SECRET key is separate. */
  words: string[];
  /** SECRET — never in publicState. */
  key: KeyKind[];
  revealed: boolean[];
  startingTeam: Team;
  activeTeam: Team;
  stage: Stage | null;
  clue: { word: string; number: number | null } | null;
  guessesMade: number;
  /** Guesses left this turn; null = unlimited (0 or ∞ clue). */
  guessesLeft: number | null;
  /** Team "considering" pins (own team only, cleared each turn). */
  pins: [number[], number[]];
  winner: Team | null;
  assassinHit: boolean;
  rounds: RoundRecord[];
  /** The turn currently being recorded (null outside a turn). */
  currentRound: RoundRecord | null;
  feed: FeedEntry[];
  /** True once a game has been played (drives Spymaster rotation). */
  played: boolean;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], words: [], key: [], revealed: [],
    startingTeam: 0, activeTeam: 0, stage: null, clue: null,
    guessesMade: 0, guessesLeft: null, pins: [[], []],
    winner: null, assassinHit: false, rounds: [], currentRound: null,
    feed: [], played: false, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
const teamMembers = (s: GameState, team: Team) => s.players.filter(p => p.team === team);
const spymasterOf = (s: GameState, team: Team) => s.players.find(p => p.team === team && p.isSpymaster);

/* ---------- word-bank helpers ---------- */

/** Syllables = space-separated tokens, lowercased. Vietnamese compound
 *  words ("máy bay", "cá sấu") are one word with several syllables. */
export function syllables(word: string): string[] {
  return word.toLowerCase().trim().split(/\s+/).filter(Boolean);
}

/** Strip Vietnamese diacritics for the fallback comparison of fully
 *  undiacriticed input. NFD handles tones and â/ê/ô; ơ/ư/đ are
 *  distinct letters with no canonical decomposition, so map them too. */
export function stripDiacritics(word: string): string {
  return word.toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/ơ/g, 'o').replace(/ư/g, 'u');
}

/** True when one word's syllables are all contained in the other's
 *  (either direction): "cá" conflicts with "cá sấu", "cửa" with
 *  "cửa sổ", "ice" with "ice cream". */
export function wordsConflict(a: string, b: string): boolean {
  const ta = syllables(a); const tb = syllables(b);
  const inB = ta.every(t => tb.includes(t));
  const inA = tb.every(t => ta.includes(t));
  return inB || inA;
}

/** Draw 25 words from the bank, never putting two syllable-conflicting
 *  words on the same board (spec §bank). */
export function drawBoard(rng: () => number, lang: WordLang): string[] {
  const bank = shuffle([...(lang === 'vi' ? WORDS_VI : WORDS_EN)], rng);
  const picked: string[] = [];
  for (const w of bank) {
    if (picked.length >= BOARD_SIZE) break;
    if (picked.some(p => wordsConflict(p, w))) continue;
    picked.push(w);
  }
  return picked;
}

/** Key: starting team 9, other team 8, 7 bystanders, 1 assassin. */
export function makeKey(rng: () => number): { key: KeyKind[]; startingTeam: Team } {
  const startingTeam: Team = rng() < 0.5 ? 0 : 1;
  const kinds: KeyKind[] = [];
  for (let i = 0; i < 9; i++) kinds.push(startingTeam === 0 ? 'red' : 'blue');
  for (let i = 0; i < 8; i++) kinds.push(startingTeam === 0 ? 'blue' : 'red');
  for (let i = 0; i < 7; i++) kinds.push('bystander');
  kinds.push('assassin');
  return { key: shuffle(kinds, rng), startingTeam };
}

/** Words of a team still unrevealed (public count — the piles of
 *  agent tiles are visible on the table in the physical game). */
export function remaining(s: GameState, team: Team): number {
  const kind: KeyKind = team === 0 ? 'red' : 'blue';
  let n = 0;
  for (let i = 0; i < BOARD_SIZE; i++) if (s.key[i] === kind && !s.revealed[i]) n++;
  return n;
}

function pushFeed(s: GameState, e: FeedEntry): void {
  s.feed = [e, ...s.feed].slice(0, 8);
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Every non-empty team has exactly one Spymaster. Repair helper used
 *  after joins / switches / disconnects. */
function ensureSpymaster(s: GameState, team: Team): void {
  const members = teamMembers(s, team);
  if (!members.length) return;
  if (members.some(p => p.isSpymaster)) return;
  members[0].isSpymaster = true;
}

/** Can the game start? 4+ players, 2+ per team, a Spymaster each. */
export function startError(s: GameState): 'needPlayers' | 'needTeams' | 'needSpymaster' | null {
  const n = connectedPlayers(s).length;
  if (n < MIN_PLAYERS) return 'needPlayers';
  if (teamMembers(s, 0).length < 2 || teamMembers(s, 1).length < 2) return 'needTeams';
  if (!spymasterOf(s, 0) || !spymasterOf(s, 1)) return 'needSpymaster';
  return null;
}

/** A player switches their own team in the lobby. The old team
 *  promotes its longest-seated member if it lost its Spymaster; a
 *  team left with no Spymaster never happens (invariant above). */
export function switchTeam(s: GameState, player: Player): boolean {
  if (s.phase !== 'lobby') return false;
  const oldTeam = player.team;
  const wasSpy = player.isSpymaster;
  player.team = player.team === 0 ? 1 : 0;
  player.isSpymaster = false;
  if (wasSpy) ensureSpymaster(s, oldTeam);
  ensureSpymaster(s, player.team);
  return true;
}

/** A player taps the crown on their own row to become their team's
 *  Spymaster (lobby only). */
export function setSpymaster(s: GameState, player: Player): boolean {
  if (s.phase !== 'lobby') return false;
  for (const p of teamMembers(s, player.team)) p.isSpymaster = p.id === player.id;
  return true;
}

/** Host shuffles everyone into two balanced teams (Spymasters re-picked
 *  as the first seat of each team). */
export function shuffleTeams(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'lobby') return false;
  const order = shuffle([...s.players], rng);
  order.forEach((p, i) => { p.team = (i % 2) as Team; p.isSpymaster = false; });
  ensureSpymaster(s, 0);
  ensureSpymaster(s, 1);
  return true;
}

function openTurn(s: GameState): void {
  s.stage = 'clue';
  s.clue = null;
  s.guessesMade = 0;
  s.guessesLeft = null;
  s.pins = [[], []];
  s.currentRound = null;
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  // Rotate Spymasters within each team on a new game (lobby toggle).
  if (s.played && s.config.rotateSpymaster) {
    for (const team of [0, 1] as Team[]) {
      const members = teamMembers(s, team);
      if (members.length < 2) continue;
      const cur = members.findIndex(p => p.isSpymaster);
      members.forEach(p => { p.isSpymaster = false; });
      members[(cur + 1) % members.length].isSpymaster = true;
    }
  }
  s.words = drawBoard(rng, s.config.wordLang);
  const { key, startingTeam } = makeKey(rng);
  s.key = key;
  s.startingTeam = startingTeam;
  s.activeTeam = startingTeam;
  s.revealed = Array(BOARD_SIZE).fill(false);
  s.winner = null;
  s.assassinHit = false;
  s.rounds = [];
  s.feed = [];
  s.played = true;
  s.phase = 'playing';
  openTurn(s);
}

function endGame(s: GameState, winner: Team, assassin: boolean): void {
  s.winner = winner;
  s.assassinHit = assassin;
  s.phase = 'results';
  s.stage = null;
  s.turnEndsAt = null;
  if (s.currentRound) { s.rounds.push(s.currentRound); s.currentRound = null; }
  pushFeed(s, { kind: assassin ? 'assassin' : 'win', winner });
}

/** Pass the turn to the other team (wrong guess, timeout, pass). */
function nextTurn(s: GameState): void {
  if (s.currentRound) { s.rounds.push(s.currentRound); s.currentRound = null; }
  s.activeTeam = (s.activeTeam === 0 ? 1 : 0) as Team;
  pushFeed(s, { kind: 'turn', team: s.activeTeam });
  openTurn(s);
}

/* ---------- clue legality ---------- */

/** Machine-checkable clue legality (rulebook: no form of a word on the
 *  table, no part of a compound word on the table, until covered).
 *  Accented comparison: "chợ" is legal with "chó" on the board (a
 *  different word). A clue typed with NO diacritics at all cannot
 *  express intent, so it is compared stripped ("cho" is blocked by
 *  either "chó" or "chợ"). A clue equal to an already-revealed word
 *  is always legal. */
export function clueError(s: GameState, text: string): 'empty' | 'tooLong' | 'boardWord' | null {
  const t = text.trim();
  if (!t) return 'empty';
  if (t.length > CLUE_MAX_LEN) return 'tooLong';
  const tokens = syllables(t);
  if (!tokens.length) return 'empty';
  // A clue typed in pure ASCII carries no diacritic intent at all, so
  // it is compared stripped ("cho" is blocked by "chó" or "chợ").
  // Any non-ASCII letter (ơ, ư, ó…) means the player chose diacritics,
  // so the comparison keeps them ("chợ" is legal with "chó" on board).
  const undiacriticed = /^[a-z0-9\s]+$/i.test(t);
  const cTokens = undiacriticed ? tokens.map(stripDiacritics) : tokens;
  const contains = (a: string[], b: string[]) => a.every(x => b.includes(x));
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (s.revealed[i]) continue;
    const wTokens = syllables(s.words[i]);
    const bTokens = undiacriticed ? wTokens.map(stripDiacritics) : wTokens;
    if (contains(cTokens, bTokens) || contains(bTokens, cTokens)) return 'boardWord';
  }
  return null;
}

/** The active team's Spymaster gives the clue (word + number; number
 *  null = ∞). Starts the guessing stage. */
export function giveClue(s: GameState, player: Player, word: string, number: number | null): boolean {
  if (s.phase !== 'playing' || s.stage !== 'clue') return false;
  if (player.team !== s.activeTeam || !player.isSpymaster) return false;
  if (number !== null && (number < 0 || number > 9)) return false;
  const clean = word.trim().slice(0, CLUE_MAX_LEN);
  if (clueError(s, clean)) return false;
  s.clue = { word: clean, number };
  s.guessesMade = 0;
  // Plus one: the team may guess number+1 times; 0 and ∞ are unlimited.
  s.guessesLeft = number === null || number === 0 ? null : number + 1;
  s.currentRound = { team: s.activeTeam, clueWord: clean, clueNumber: number, guessed: [] };
  s.stage = 'guess';
  armClock(s);
  pushFeed(s, { kind: 'clue', team: s.activeTeam, by: player.id, word: clean, clueNumber: number });
  return true;
}

/** Operatives of the active team who may guess (never the Spymaster). */
function guessers(s: GameState): Player[] {
  return teamMembers(s, s.activeTeam).filter(p => !p.isSpymaster);
}

/** An Operative taps a card to guess it. Returns the revealed kind, or
 *  null when the guess was rejected. */
export function guess(s: GameState, player: Player, idx: number): KeyKind | null {
  if (s.phase !== 'playing' || s.stage !== 'guess') return null;
  if (player.team !== s.activeTeam || player.isSpymaster) return null;
  if (idx < 0 || idx >= BOARD_SIZE || s.revealed[idx]) return null;
  const kind = s.key[idx];
  s.revealed[idx] = true;
  s.guessesMade += 1;
  s.currentRound?.guessed.push({ word: s.words[idx], kind });
  pushFeed(s, { kind: 'guess', team: s.activeTeam, by: player.id, word: s.words[idx] });
  const own: KeyKind = s.activeTeam === 0 ? 'red' : 'blue';
  const foe: KeyKind = s.activeTeam === 0 ? 'blue' : 'red';
  if (kind === 'assassin') {
    endGame(s, (1 - s.activeTeam) as Team, true);
    return kind;
  }
  if (kind === own) {
    if (remaining(s, s.activeTeam) === 0) { endGame(s, s.activeTeam, false); return kind; }
    if (s.guessesLeft !== null) {
      s.guessesLeft -= 1;
      if (s.guessesLeft <= 0) nextTurn(s);
    }
    return kind;
  }
  // Opponent's word (helps them — they may win on it) or a bystander:
  // the turn ends at once.
  if (kind === foe && remaining(s, (1 - s.activeTeam) as Team) === 0) {
    endGame(s, (1 - s.activeTeam) as Team, false);
    return kind;
  }
  nextTurn(s);
  return kind;
}

/** The guessing team stops voluntarily — only after at least one
 *  guess (rulebook: must guess at least once). */
export function endGuessing(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  if (player.team !== s.activeTeam || player.isSpymaster) return false;
  if (s.guessesMade < 1) return false;
  nextTurn(s);
  return true;
}

/** Long-press a card to pin the team's "considering" marker on it
 *  (effect, not text). Own team only, unrevealed cards only. */
export function togglePin(s: GameState, player: Player, idx: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  if (player.team !== s.activeTeam || player.isSpymaster) return false;
  if (idx < 0 || idx >= BOARD_SIZE || s.revealed[idx]) return false;
  const pins = s.pins[s.activeTeam];
  const at = pins.indexOf(idx);
  if (at >= 0) pins.splice(at, 1);
  else pins.push(idx);
  return true;
}

/** Timer / disconnect defaults (never a silent skip, never a stuck
 *  table): a forgotten clue passes the turn with no clue; a forgotten
 *  guess ends the turn; a team with no connected Operative left cannot
 *  keep the turn. */
export function autoStep(s: GameState): void {
  if (s.phase !== 'playing' || !s.stage) return;
  if (s.stage === 'clue') { nextTurn(s); return; }
  // guess stage
  const anyGuesser = guessers(s).some(p => p.connected);
  if (!anyGuesser) { nextTurn(s); return; }
  nextTurn(s);
}

/* ---------- state views ---------- */

/** Public state: NEVER carries the key while the game is live. The
 *  remaining counts per team are public (the agent-tile piles are
 *  visible on the table), revealed cells show their colour, and the
 *  full key is public once the game ends (results review). */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    stage: s.stage, words: s.words, revealed: s.revealed,
    /** Colour of revealed cells only (null while unrevealed). */
    revealedKinds: s.key.map((k, i) => (s.revealed[i] ? k : null)) as (KeyKind | null)[],
    /** The full key, only after the game ends. */
    key: s.phase === 'results' ? [...s.key] : null,
    startingTeam: s.startingTeam, activeTeam: s.activeTeam,
    clue: s.clue, guessesMade: s.guessesMade, guessesLeft: s.guessesLeft,
    pins: s.pins, remaining: [remaining(s, 0), remaining(s, 1)] as [number, number],
    winner: s.winner, assassinHit: s.assassinHit,
    rounds: s.rounds, currentRound: s.currentRound,
    feed: s.feed, turnEndsAt: s.turnEndsAt, chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, team: p.team, isSpymaster: p.isSpymaster, isBot: !!p.isBot,
    })),
  };
}

/** Rulebook silence: from giving the clue until the turn ends, the
 *  Spymaster may not communicate at all — no chat, no reactions, no
 *  voice. The host engine drops their chat; the client mutes voice. */
export function spymasterSilenced(s: GameState, playerId: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'guess') return false;
  const p = byId(s, playerId);
  return !!p && p.team === s.activeTeam && p.isSpymaster;
}

export function privateState(s: GameState, me: Player) {
  return {
    /** Only the two Spymasters ever receive the key. */
    key: me.isSpymaster && s.phase !== 'lobby' ? [...s.key] : null,
    myTeam: me.team,
    isSpymaster: me.isSpymaster,
  };
}
