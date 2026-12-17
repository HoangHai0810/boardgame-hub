// No Thanks! — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/no-thanks/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// No Thanks! (Thorsten Gimmler, AMIGO 2004, originally *Geschenkt!*).
// Rules re-verified 2026-12-17 against the AMIGO/Mayfair English
// rulebook v1.0 and cross-checked with the AMIGO-licensed Board Game
// Arena adaptation and BoardGameGeek data. Implemented exactly:
// 3–7 players; 33 cards numbered 3–35; each round 9 cards are set
// aside unseen leaving a 24-card deck; chips 11 each (3–5p), 9 (6p),
// 7 (7p), kept SECRET in hand. The active card is face up: on your
// turn either place 1 chip on it (illegal with 0 chips) and play
// passes left, or take the card plus every chip on it into your
// face-up play area, flip a new active card and decide again. The
// round ends when the last active card is taken. Scoring: a card is
// worth its face value, but a consecutive run scores only its lowest
// card; minus 1 per chip left. Lowest total wins; ties share.
// The rulebook recommends 4 cumulative rounds (1 is allowed) — lobby
// toggle 1/2/4. The Amigo variant (3–5p: 10 chips, 10/20/30 removed
// plus 6 more random) is a lobby mode; Hidden Tiger and the 2024
// special cards are not in v1.

export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'results';
export type Mode = 'classic' | 'amigo';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 7;

/** Starting chips by player count (official table). Amigo variant is
 *  10 chips and only defined for 3–5 players. */
export function chipsFor(n: number, mode: Mode): number {
  if (mode === 'amigo' && n <= 5) return 10;
  if (n <= 5) return 11;
  if (n === 6) return 9;
  return 7;
}
/** Whether the Amigo variant actually applies at this player count. */
export const amigoApplies = (n: number, mode: Mode): boolean => mode === 'amigo' && n >= 3 && n <= 5;

export interface Config {
  mode: Mode;
  rounds: 1 | 2 | 4;
  turnSeconds: 15 | 30 | 60 | 0;
}
export const DEFAULT_CONFIG: Config = { mode: 'classic', rounds: 1, turnSeconds: 30 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  /** Chips in hand — SECRET, never in publicState during a round. */
  chips: number;
  /** Cards taken this round, face up in front of the player (public). */
  cards: number[];
  /** Cumulative score over finished rounds (public). */
  total: number;
  /** Score of each finished round (public). */
  roundScores: number[];
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type ActionKind = 'pass' | 'take';
export interface LastAction {
  kind: ActionKind;
  playerId: string;
  playerName: string;
  /** The card that was passed on / taken (public). */
  card: number;
  /** Chips that were on the card when taken (take only). */
  chips: number;
  seq: number;
}

export interface TakeRecord { playerId: string; playerName: string; card: number; chips: number; round: number }

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  /** Remaining draw deck (secret order); active card is separate. */
  deck: number[];
  /** Face-up card being decided on; null between rounds. */
  active: number | null;
  /** Chips piled on the active card (public). */
  pile: number;
  turnId: string | null;
  /** Seat index that started the current round (rotates each round). */
  starterIdx: number;
  round: number; // 1-based
  /** Increments on every pass/take — clients key effects off it. */
  seq: number;
  winnerIds: string[];
  lastAction: LastAction | null;
  takeLog: TakeRecord[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], deck: [], active: null, pile: 0,
    turnId: null, starterIdx: 0, round: 1, seq: 0, winnerIds: [],
    lastAction: null, takeLog: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** The 33-card deck: one each of 3–35. */
export function buildDeck(): number[] {
  const out: number[] = [];
  for (let v = 3; v <= 35; v++) out.push(v);
  return out;
}

/** Group sorted cards into consecutive runs: [[8],[13,14,15],[17]]. */
export function runsOf(cards: number[]): number[][] {
  const sorted = [...cards].sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const c of sorted) {
    const last = runs[runs.length - 1];
    if (last && c === last[last.length - 1] + 1) last.push(c);
    else runs.push([c]);
  }
  return runs;
}

/** Card points: only the lowest card of each run counts. */
export function cardPoints(cards: number[]): number {
  return runsOf(cards).reduce((sum, r) => sum + r[0], 0);
}

/** Round score: card points minus chips left (can be negative). */
export const roundScore = (cards: number[], chips: number): number => cardPoints(cards) - chips;

/** Marginal card-point change if `card` joins `cards` (0 when it
 *  extends a run upward, negative when it bridges or undercuts). */
export function marginalCost(cards: number[], card: number): number {
  return cardPoints([...cards, card]) - cardPoints(cards);
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);

export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function armClock(s: GameState): void {
  const sec = s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/* ---------- setup & turn flow ---------- */

/** Deal a fresh round: 9 cards set aside unseen (Amigo variant first
 *  removes 10/20/30, then 6 more), chips per the official table. */
export function dealRound(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  let pool = buildDeck();
  if (amigoApplies(n, s.config.mode)) {
    pool = pool.filter(v => v !== 10 && v !== 20 && v !== 30);
    shuffle(pool, rng);
    pool.splice(0, 6); // six more random cards set aside unseen
  } else {
    shuffle(pool, rng);
    pool.splice(0, 9); // nine cards set aside unseen
  }
  s.deck = pool; // 24 cards
  for (const p of s.players) {
    p.chips = chipsFor(n, s.config.mode);
    p.cards = [];
  }
  s.active = s.deck.pop() ?? null;
  s.pile = 0;
  s.lastAction = null;
  s.turnId = s.players[s.starterIdx % n]?.id ?? null;
  s.phase = 'playing';
  armClock(s);
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  for (const p of s.players) { p.total = 0; p.roundScores = []; }
  s.round = 1;
  s.seq = 0;
  s.winnerIds = [];
  s.takeLog = [];
  // Rulebook: whoever most recently received a gift starts; online the
  // seat is random. Later rounds rotate left from the starter.
  s.starterIdx = Math.floor(rng() * s.players.length);
  dealRound(s, rng);
}

/** Pay 1 chip onto the active card; play passes left. Illegal with
 *  0 chips — then the card must be taken. */
export function passCard(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id || s.active === null) return false;
  if (player.chips <= 0) return false;
  player.chips -= 1;
  s.pile += 1;
  s.seq += 1;
  s.lastAction = { kind: 'pass', playerId: player.id, playerName: player.name, card: s.active, chips: s.pile, seq: s.seq };
  const i = s.players.findIndex(p => p.id === player.id);
  s.turnId = s.players[(i + 1) % s.players.length].id;
  armClock(s);
  return true;
}

/** Take the active card and every chip on it, flip the next card and
 *  decide again (same player). Taking the last card ends the round. */
export function takeCard(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id || s.active === null) return false;
  const card = s.active;
  const chips = s.pile;
  player.cards.push(card);
  player.cards.sort((a, b) => a - b);
  player.chips += chips;
  s.seq += 1;
  s.lastAction = { kind: 'take', playerId: player.id, playerName: player.name, card, chips, seq: s.seq };
  s.takeLog.push({ playerId: player.id, playerName: player.name, card, chips, round: s.round });
  s.pile = 0;
  if (s.deck.length === 0) {
    s.active = null;
    finishRound(s);
    return true;
  }
  s.active = s.deck.pop() ?? null;
  armClock(s);
  return true;
}

function finishRound(s: GameState): void {
  for (const p of s.players) {
    const score = roundScore(p.cards, p.chips);
    p.roundScores.push(score);
    p.total += score;
  }
  s.turnId = null;
  s.turnEndsAt = null;
  if (s.round >= s.config.rounds) {
    const best = Math.min(...s.players.map(p => p.total));
    s.winnerIds = s.players.filter(p => p.total === best).map(p => p.id);
    s.phase = 'results';
  } else {
    s.phase = 'roundEnd';
  }
}

/** Host advances from roundEnd into the next round (starter rotates). */
export function nextRound(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'roundEnd') return false;
  s.round += 1;
  s.starterIdx = (s.starterIdx + 1) % s.players.length;
  dealRound(s, rng);
  return true;
}

/* ---------- defaults (timer / disconnect) ---------- */

/** Forgotten-action default: pay a chip if able (a visible pass),
 *  otherwise the forced take. Never a silent skip. */
export function autoStep(s: GameState): void {
  if (s.phase !== 'playing') return;
  const p = byId(s, s.turnId);
  if (!p) return;
  if (p.chips > 0) passCard(s, p);
  else takeCard(s, p);
}

/** A disconnected turn player never holds the table. */
export function autoForDisconnected(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || player.connected || s.turnId !== player.id) return false;
  autoStep(s);
  return true;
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
    chips: 0, cards: [], total: 0, roundScores: [],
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

/** Public state: NEVER carries chip counts in hand (secret by the
 *  rulebook), the deck order, or the set-aside cards. Chips are only
 *  revealed once a round ends (roundEnd/results), when scoring needs
 *  them. Taken cards, the active card and the pile are public. */
export function publicState(s: GameState) {
  const revealChips = s.phase === 'roundEnd' || s.phase === 'results';
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    amigoActive: amigoApplies(s.players.length, s.config.mode),
    active: s.active,
    pile: s.pile,
    deckCount: s.deck.length,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    round: s.round,
    seq: s.seq,
    lastAction: s.lastAction ? { ...s.lastAction } : null,
    takeLog: s.takeLog.map(r => ({ ...r })),
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      cards: [...p.cards],
      runs: runsOf(p.cards),
      cardPoints: cardPoints(p.cards),
      chips: revealChips ? p.chips : null,
      total: p.total,
      roundScores: [...p.roundScores],
    })),
  };
}

/** Private state for one viewer: my secret chip count only. */
export function privateState(s: GameState, me: Player) {
  return {
    chips: me.chips,
    canAct: s.phase === 'playing' && s.turnId === me.id,
    canPass: s.phase === 'playing' && s.turnId === me.id && me.chips > 0,
  };
}
