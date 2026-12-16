// Trio — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/trio/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Trio (Kaya Miyano, Cocktail Games / Happy Camper). Rules re-verified
// 2026-12-16 against the official Cocktail Games EN rulebook PDF and
// cross-checked with BoardGameGeek (the original Japanese *nana* and its
// changes for Trio), GeekDad and Geeky Hobbies. The Trio edition is
// implemented exactly: 3–6 players; 36 cards, three copies each of
// 1–12, ALL cards used at every count. Setup hand/middle: 3p 9/9,
// 4p 7/8, 5p 6/6, 6p 5/6. Hands are kept sorted lowest→highest, secret;
// middle cards face down in fixed positions.
//
// Turn: reveal cards ONE at a time — either any face-down middle card,
// or the LOWEST or HIGHEST card of any player's hand including your own
// (never a middle card of a hand; one card per request; the same action
// may repeat, e.g. ask for the new highest). As soon as two revealed
// numbers differ, all revealed cards return to where they came from and
// the turn passes. Three identical numbers = a trio: take them face up,
// turn passes (no extra turn). An empty-handed player still plays with
// the middle and other hands. Win immediately: SIMPLE — any 3 trios or
// the trio of 7s; SPICY — 2 connected trios (connected = sum or
// difference 7, printed in the card corners) or the trio of 7s.
// The official team variant (4/6p) is not in v1.

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'reveal' | 'pause';
export type Mode = 'simple' | 'spicy';
export type End = 'low' | 'high';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;

/** Cards dealt to each hand, by player count (official setup table). */
export const handFor = (n: number): number => ({ 3: 9, 4: 7, 5: 6, 6: 5 } as Record<number, number>)[n] ?? 5;
/** Cards placed face down in the middle, by player count. */
export const middleFor = (n: number): number => 36 - n * handFor(n);

/** Connected numbers for Spicy mode (printed in the card corners):
 *  pairs that sum to 7 or differ by 7. 7 itself connects to nothing —
 *  its trio wins outright instead. */
export function connectedFor(v: number): number[] {
  const out: number[] = [];
  if (7 - v >= 1 && 7 - v !== v) out.push(7 - v);
  if (v + 7 <= 12) out.push(v + 7);
  if (v - 7 >= 1) out.push(v - 7);
  return [...new Set(out)].sort((a, b) => a - b);
}
export const areConnected = (a: number, b: number): boolean => a !== b && (a + b === 7 || Math.abs(a - b) === 7);

/** Has this set of won trios won the game in this mode? */
export function hasWon(trios: number[], mode: Mode): boolean {
  if (trios.includes(7)) return true;
  if (mode === 'simple') return trios.length >= 3;
  for (let i = 0; i < trios.length; i++)
    for (let j = i + 1; j < trios.length; j++)
      if (areConnected(trios[i], trios[j])) return true;
  return false;
}

export interface Config {
  mode: Mode;
  turnSeconds: 15 | 30 | 60 | 0;
}
export const DEFAULT_CONFIG: Config = { mode: 'simple', turnSeconds: 30 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  /** Hand, kept sorted lowest→highest (private). Cards currently
   *  revealed on the table are NOT in here until they return. */
  hand: number[];
  /** Trio values won, face up in front of the player (public). */
  trios: number[];
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type RevealSource =
  | { kind: 'hand'; playerId: string; end: End }
  | { kind: 'middle'; index: number };

export interface Revealed { source: RevealSource; value: number }

export type ActionKind = 'reveal' | 'mismatch' | 'trio';
export interface LastAction {
  kind: ActionKind;
  playerId: string;
  playerName: string;
  /** Trio value only (public once collected). Reveal/mismatch values
   *  are NOT kept here: remembering returned cards is the game, so the
   *  public snapshot must not retain them after the pause. */
  value?: number;
  turnNo: number;
  seq: number;
}

export interface TrioRecord { playerId: string; playerName: string; value: number; turnNo: number }

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage;
  config: Config;
  players: Player[];
  /** Middle row, fixed positions; null = taken (revealed or collected). */
  middle: (number | null)[];
  /** Cards revealed this turn, in order (public while on the table). */
  revealed: Revealed[];
  /** Why the table is paused: mismatch (cards return) or trio (collected). */
  pauseKind: 'mismatch' | 'trio' | null;
  turnId: string | null;
  turnNo: number;
  /** Increments on every reveal/resolution — clients key effects and
   *  bot memory observations off it. */
  revealSeq: number;
  winnerIds: string[];
  lastAction: LastAction | null;
  trioLog: TrioRecord[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: 'reveal', config: { ...DEFAULT_CONFIG },
    players: [], middle: [], revealed: [], pauseKind: null,
    turnId: null, turnNo: 0, revealSeq: 0, winnerIds: [], lastAction: null,
    trioLog: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** The 36-card deck: three copies each of 1–12. */
export function buildDeck(): number[] {
  const out: number[] = [];
  for (let v = 1; v <= 12; v++) out.push(v, v, v);
  return out;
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

function record(s: GameState, player: Player, kind: ActionKind, value?: number): void {
  s.revealSeq += 1;
  s.lastAction = { kind, playerId: player.id, playerName: player.name, value, turnNo: s.turnNo, seq: s.revealSeq };
}

/* ---------- setup & turn flow ---------- */

export function startGame(s: GameState, rng: () => number = Math.random): void {
  const n = s.players.length;
  const deck = shuffle(buildDeck(), rng);
  for (const p of s.players) {
    p.hand = deck.splice(0, handFor(n)).sort((a, b) => a - b);
    p.trios = [];
  }
  s.middle = deck.splice(0, middleFor(n));
  s.revealed = [];
  s.pauseKind = null;
  s.winnerIds = [];
  s.lastAction = null;
  s.trioLog = [];
  s.turnNo = 1;
  s.revealSeq = 0;
  s.phase = 'playing';
  s.stage = 'reveal';
  // The rulebook's first player ate avocado most recently; online the
  // seat is random. Play proceeds clockwise (seat order).
  const starter = s.players[Math.floor(rng() * n)] ?? s.players[0];
  s.turnId = starter.id;
  armClock(s);
}

/** Every legal reveal source right now (empty hands and taken middle
 *  slots excluded). A 1-card hand offers the same card as low and high. */
export function legalReveals(s: GameState): RevealSource[] {
  const out: RevealSource[] = [];
  for (const p of s.players) {
    if (p.hand.length === 0) continue;
    out.push({ kind: 'hand', playerId: p.id, end: 'low' });
    out.push({ kind: 'hand', playerId: p.id, end: 'high' });
  }
  s.middle.forEach((v, index) => { if (v !== null) out.push({ kind: 'middle', index }); });
  return out;
}

/** Reveal one card. The turn player only, one card at a time: a
 *  mismatch pauses the table (cards then return), a third match pauses
 *  as a trio (cards then collected), otherwise the same player reveals
 *  again. Returns false on any illegal reveal. */
export function reveal(s: GameState, player: Player, source: RevealSource): boolean {
  if (s.phase !== 'playing' || s.stage !== 'reveal' || s.turnId !== player.id) return false;
  let value: number;
  if (source.kind === 'hand') {
    const target = byId(s, source.playerId);
    if (!target || target.hand.length === 0) return false;
    value = source.end === 'low' ? target.hand.shift()! : target.hand.pop()!;
  } else {
    if (!Number.isInteger(source.index) || source.index < 0 || source.index >= s.middle.length) return false;
    const v = s.middle[source.index];
    if (v === null) return false;
    value = v;
    s.middle[source.index] = null;
  }
  s.revealed.push({ source, value });
  const first = s.revealed[0].value;
  if (value !== first) {
    s.stage = 'pause';
    s.pauseKind = 'mismatch';
    s.turnEndsAt = null;
    record(s, player, 'mismatch');
    return true;
  }
  if (s.revealed.length === 3) {
    s.stage = 'pause';
    s.pauseKind = 'trio';
    s.turnEndsAt = null;
    player.trios.push(value);
    s.trioLog.push({ playerId: player.id, playerName: player.name, value, turnNo: s.turnNo });
    if (hasWon(player.trios, s.config.mode)) s.winnerIds = [player.id];
    record(s, player, 'trio', value);
    return true;
  }
  record(s, player, 'reveal');
  armClock(s);
  return true;
}

/** Host timer: after the pause, return mismatch cards to where they
 *  came from (hands re-sort, middle slots refill in place) or clear the
 *  collected trio, then pass the turn — or end the game if the trio
 *  won it. */
export function advancePause(s: GameState): boolean {
  if (s.phase !== 'playing' || s.stage !== 'pause') return false;
  if (s.pauseKind === 'mismatch') {
    for (const r of s.revealed) {
      if (r.source.kind === 'hand') {
        const owner = byId(s, r.source.playerId);
        if (owner) { owner.hand.push(r.value); owner.hand.sort((a, b) => a - b); }
      } else {
        s.middle[r.source.index] = r.value;
      }
    }
  }
  s.revealed = [];
  s.pauseKind = null;
  if (s.winnerIds.length > 0) {
    s.phase = 'results';
    s.turnId = null;
    s.turnEndsAt = null;
    return true;
  }
  const i = s.players.findIndex(p => p.id === s.turnId);
  const next = s.players[(i + 1) % s.players.length];
  s.turnId = next.id;
  s.turnNo += 1;
  s.stage = 'reveal';
  armClock(s);
  return true;
}

/* ---------- defaults (timer / disconnect) ---------- */

/** The sensible forgotten-action reveal: own lowest card, else the
 *  first face-down middle card, else the next player's lowest. Always
 *  a real, visible reveal — never a silent skip. */
export function defaultReveal(s: GameState, player: Player): RevealSource | null {
  if (player.hand.length > 0) return { kind: 'hand', playerId: player.id, end: 'low' };
  const idx = s.middle.findIndex(v => v !== null);
  if (idx >= 0) return { kind: 'middle', index: idx };
  const i = s.players.findIndex(p => p.id === player.id);
  for (let k = 1; k <= s.players.length; k++) {
    const p = s.players[(i + k) % s.players.length];
    if (p.hand.length > 0) return { kind: 'hand', playerId: p.id, end: 'low' };
  }
  return null;
}

/** Timer default: advance a pause, or auto-reveal for the turn player. */
export function autoStep(s: GameState): void {
  if (s.phase !== 'playing') return;
  if (s.stage === 'pause') { advancePause(s); return; }
  const p = byId(s, s.turnId);
  if (!p) return;
  const src = defaultReveal(s, p);
  if (src) reveal(s, p, src);
}

/** A disconnected turn player never holds the table: their default
 *  reveal happens at once. */
export function autoForDisconnected(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || player.connected) return false;
  if (s.stage !== 'reveal' || s.turnId !== player.id) return false;
  const src = defaultReveal(s, player);
  return src ? reveal(s, player, src) : false;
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
    hand: [], trios: [],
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

/** Public state: NEVER carries hand contents or middle values. What IS
 *  public: hand counts, middle slots still occupied, trios won, the
 *  cards revealed this turn, whose turn it is, and the trio log. */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    middlePresent: s.middle.map(v => v !== null),
    middleCount: s.middle.filter(v => v !== null).length,
    revealed: s.revealed.map(r => ({ source: { ...r.source }, value: r.value })),
    pauseKind: s.pauseKind,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    turnNo: s.turnNo,
    revealSeq: s.revealSeq,
    lastAction: s.lastAction ? { ...s.lastAction } : null,
    trioLog: s.trioLog.map(r => ({ ...r })),
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length,
      trios: [...p.trios],
      trioCount: p.trios.length,
    })),
  };
}

/** Private state for one viewer: my sorted hand only. */
export function privateState(s: GameState, me: Player) {
  return {
    hand: [...me.hand],
    canAct: s.phase === 'playing' && s.stage === 'reveal' && s.turnId === me.id,
  };
}
