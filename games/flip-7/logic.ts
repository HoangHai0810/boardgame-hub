// Flip 7 — rules engine. One source of truth for the game's rules,
// used by the browser host (client/src/games/flip-7/hostEngine.ts).
// The dedicated Socket.IO server does NOT run this game
// (GAME_NOT_SUPPORTED); the public MQTT/PeerJS transports use the
// browser host engine.
//
// Flip 7 (Eric Olsen, The Op / USAopoly 2024). Rules re-verified
// 2026-12-18 against the official rulebook Ruleset Edition 3.1 and
// cross-checked with the publisher's FAQ pages and secondary rule
// summaries. Implemented exactly: 94 cards — 79 Numbers (twelve 12s
// down to one 1, plus one 0), 6 Score Modifiers (+2/+4/+6/+8/+10/x2),
// 3 each of Freeze / Flip Three / Second Chance. The Dealer deals one
// face-up card to each player starting on their left (an Action card
// pauses the deal and resolves at once), then offers each active
// player Hit or Stay in turn. Stay is legal only with a card in front
// of you. A duplicate Number busts (0 for the round, modifiers
// included) unless a Second Chance is discarded with the duplicate.
// Seven different Numbers ends the round immediately for everyone and
// scores +15. Freeze banks the receiver and puts them out; Flip
// Three forces the next three cards one at a time (all types count,
// stop only on bust/Flip 7, a revealed Freeze/Flip Three resolves
// after the three and only if the receiver has not busted). Second
// Chance: one per player, an extra must be given to another active
// player without one or discarded; unused ones die at round end.
// Scoring: sum Numbers, x2 doubles that sum only, then add the +
// modifiers, then the +15. Round cards are set aside, NOT shuffled
// back; the remaining deck passes left to the new Dealer, and the
// set-aside cards are shuffled in only when the deck runs out (cards
// in front of players, even busted, stay put mid-round). First to
// 200 at a round's end wins, highest total if several pass it; the
// rulebook is silent on a tie at 200+, so another round is played
// until it breaks. Platform caps seats at 8 (box: 3+, 18 per deck);
// target 100/300 are labelled house options, 200 is the official one.

export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'results';
export type ActionKind = 'freeze' | 'flipThree' | 'secondChance';
export type Status = 'active' | 'stayed' | 'frozen' | 'busted';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const FLIP7_BONUS = 15;

/** Card codes: 'n0'…'n12' Numbers, 'm2'/'m4'/'m6'/'m8'/'m10'/'mx2'
 *  Modifiers, 'aFreeze'/'aFlipThree'/'aSecondChance' Actions. */
export type CardCode = string;
export const isNumber = (c: CardCode) => c.startsWith('n');
export const numberValue = (c: CardCode) => Number(c.slice(1));
export const isModifier = (c: CardCode) => c.startsWith('m');
export const modifierLabel = (c: CardCode) => (c === 'mx2' ? 'x2' : `+${c.slice(1)}`);
export const actionOf = (c: CardCode): ActionKind | null =>
  c === 'aFreeze' ? 'freeze' : c === 'aFlipThree' ? 'flipThree' : c === 'aSecondChance' ? 'secondChance' : null;
/** Copies of a Number value in the 94-card deck (0 and 1 appear once). */
export const copiesOf = (v: number) => Math.max(1, v);

export interface Config {
  target: 100 | 200 | 300;
  turnSeconds: 15 | 30 | 60 | 0;
}
export const DEFAULT_CONFIG: Config = { target: 200, turnSeconds: 30 };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  /** Number cards in the line, in flip order (public). */
  numbers: number[];
  /** Modifier labels above the line: '+2'…'+10', 'x2' (public). */
  modifiers: string[];
  secondChance: boolean;
  status: Status;
  /** Cards that died in front of the player this round (the busting
   *  duplicate) — they join the set-aside pile only at round end. */
  deadCards: CardCode[];
  total: number;
  roundScores: number[];
  lastRoundScore: number;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export type EventKind =
  | 'number' | 'modifier' | 'secondChance' | 'secondChancePass' | 'secondChanceLost'
  | 'freeze' | 'flipThree' | 'held' | 'bust' | 'saved' | 'stay' | 'flip7';

export interface GameEvent {
  kind: EventKind;
  playerId: string; playerName: string;
  targetId?: string; targetName?: string;
  /** Card code drawn / played, when one is involved (public). */
  card?: CardCode;
  round: number;
  seq: number;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  config: Config;
  players: Player[];
  /** Remaining deck (secret order). Persists across rounds. */
  deck: CardCode[];
  /** Set-aside cards; shuffled in only when the deck runs out. */
  discard: CardCode[];
  dealerIdx: number;
  round: number; // 1-based
  /** Player who owes a decision (Hit/Stay, or an action target). */
  turnId: string | null;
  /** An action card waiting for its chooser to pick a target. */
  pending: { action: ActionKind; chooserId: string } | null;
  /** Seats still owed their initial card, in deal order. */
  dealQueue: string[];
  /** A Flip Three sequence being flipped, one card per advance(). */
  forced: { playerId: string; remaining: number; deferred: ActionKind[] } | null;
  /** Freeze/Flip Three cards revealed during a Flip Three, resolved
   *  after the three (chooser = the Flip Three receiver). */
  deferred: { chooserId: string; actions: ActionKind[] } | null;
  /** Where play resumes once dealing/forcing/choosing all settle. */
  resume: { kind: 'deal' } | { kind: 'turn'; fromIdx: number } | null;
  flip7By: string | null;
  seq: number;
  events: GameEvent[];
  winnerIds: string[];
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', config: { ...DEFAULT_CONFIG },
    players: [], deck: [], discard: [], dealerIdx: 0, round: 1,
    turnId: null, pending: null, dealQueue: [], forced: null,
    deferred: null, resume: null, flip7By: null, seq: 0, events: [],
    winnerIds: [], turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** The official 94-card deck. */
export function buildDeck(): CardCode[] {
  const out: CardCode[] = [];
  for (let v = 0; v <= 12; v++) for (let i = 0; i < copiesOf(v); i++) out.push(`n${v}`);
  for (const m of ['m2', 'm4', 'm6', 'm8', 'm10', 'mx2']) out.push(m);
  for (let i = 0; i < 3; i++) out.push('aFreeze', 'aFlipThree', 'aSecondChance');
  return out;
}

/** Line score in rulebook order: sum Numbers, x2 doubles that sum
 *  only, then add the + modifiers. The Flip 7 +15 is added by the
 *  round scorer, never doubled. */
export function lineScore(numbers: number[], modifiers: string[]): number {
  let score = numbers.reduce((a, b) => a + b, 0);
  if (modifiers.includes('x2')) score *= 2;
  for (const m of modifiers) if (m.startsWith('+')) score += Number(m.slice(1));
  return score;
}

export const hasCard = (p: Player) => p.numbers.length > 0 || p.modifiers.length > 0 || p.secondChance;
const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const idxOf = (s: GameState, id?: string | null) => s.players.findIndex(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
const activePlayers = (s: GameState) => s.players.filter(p => p.status === 'active');

export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function armClock(s: GameState): void {
  const sec = s.config.turnSeconds;
  s.turnEndsAt = sec > 0 && s.turnId ? Date.now() + sec * 1000 : null;
}

function emit(s: GameState, kind: EventKind, player: Player, extra: Partial<GameEvent> = {}): void {
  s.seq += 1;
  s.events.push({ kind, playerId: player.id, playerName: player.name, round: s.round, seq: s.seq, ...extra });
  if (s.events.length > 120) s.events.splice(0, s.events.length - 120);
}

/** Legal targets for the pending action (empty when none pending). */
export function eligibleTargets(s: GameState): Player[] {
  if (!s.pending) return [];
  const { action, chooserId } = s.pending;
  if (action === 'secondChance') {
    return activePlayers(s).filter(p => p.id !== chooserId && !p.secondChance);
  }
  return activePlayers(s); // Freeze / Flip Three: any active, self included
}

/* ---------- setup & flow ---------- */

function clearLine(p: Player): void {
  p.numbers = []; p.modifiers = []; p.secondChance = false;
  p.status = 'active'; p.deadCards = [];
}

/** Set the previous round's cards aside (never shuffled back yet),
 *  then queue the initial deal starting left of the Dealer. */
function beginRound(s: GameState): void {
  for (const p of s.players) {
    for (const v of p.numbers) s.discard.push(`n${v}`);
    for (const m of p.modifiers) s.discard.push(m === 'x2' ? 'mx2' : `m${m.slice(1)}`);
    if (p.secondChance) s.discard.push('aSecondChance');
    s.discard.push(...p.deadCards);
    clearLine(p);
  }
  s.flip7By = null;
  s.pending = null; s.forced = null; s.deferred = null;
  s.resume = { kind: 'deal' };
  s.turnId = null; s.turnEndsAt = null;
  const n = s.players.length;
  s.dealQueue = Array.from({ length: n }, (_, i) => s.players[(s.dealerIdx + 1 + i) % n].id);
  s.phase = 'playing';
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  for (const p of s.players) { p.total = 0; p.roundScores = []; p.lastRoundScore = 0; clearLine(p); }
  s.round = 1;
  s.seq = 0;
  s.events = [];
  s.winnerIds = [];
  s.deck = shuffle(buildDeck(), rng);
  s.discard = [];
  s.dealerIdx = Math.floor(rng() * s.players.length);
  beginRound(s);
}

/** Host advances from roundEnd: deck passes left, new Dealer. */
export function nextRound(s: GameState): boolean {
  if (s.phase !== 'roundEnd') return false;
  s.round += 1;
  s.dealerIdx = (s.dealerIdx + 1) % s.players.length;
  beginRound(s);
  return true;
}

function drawCard(s: GameState, rng: () => number): CardCode | null {
  if (s.deck.length === 0 && s.discard.length > 0) {
    // The only reshuffle the rulebook allows: set-aside cards become
    // the deck. Cards in front of players stay where they are.
    s.deck = shuffle(s.discard, rng);
    s.discard = [];
  }
  return s.deck.pop() ?? null;
}

/** Resolve one flipped card for `player`. `source` is where the flip
 *  came from; Freeze/Flip Three flipped inside a Flip Three sequence
 *  are held (deferred) instead of resolving at once. */
function resolveFlip(s: GameState, player: Player, card: CardCode, source: 'deal' | 'hit' | 'forced'): void {
  if (isNumber(card)) {
    const v = numberValue(card);
    if (player.numbers.includes(v)) {
      if (player.secondChance) {
        player.secondChance = false;
        s.discard.push('aSecondChance', card);
        emit(s, 'saved', player, { card });
      } else {
        player.status = 'busted';
        player.deadCards.push(card);
        emit(s, 'bust', player, { card });
      }
      return;
    }
    player.numbers.push(v);
    emit(s, 'number', player, { card });
    if (player.numbers.length === 7) {
      s.flip7By = player.id;
      emit(s, 'flip7', player, { card });
    }
    return;
  }
  if (isModifier(card)) {
    player.modifiers.push(modifierLabel(card));
    emit(s, 'modifier', player, { card });
    return;
  }
  const action = actionOf(card)!;
  if (action === 'secondChance') {
    if (!player.secondChance && player.status === 'active') {
      player.secondChance = true;
      emit(s, 'secondChance', player, { card });
    } else if (activePlayers(s).some(p => p.id !== player.id && !p.secondChance)) {
      // One per player: the extra must be given away — chooser picks.
      s.pending = { action, chooserId: player.id };
      emit(s, 'held', player, { card });
    } else {
      s.discard.push(card);
      emit(s, 'secondChanceLost', player, { card });
    }
    return;
  }
  // Freeze / Flip Three
  if (source === 'forced' && s.forced) {
    s.forced.deferred.push(action);
    emit(s, 'held', player, { card });
  } else {
    s.pending = { action, chooserId: player.id };
    emit(s, 'held', player, { card });
  }
}

/** After every action: end the round, surface the next choice, or
 *  hand the Hit/Stay offer to the next active player. */
function settle(s: GameState): void {
  if (s.phase !== 'playing') return;
  if (s.flip7By || activePlayers(s).length === 0) { finishRound(s); return; }
  if (s.pending) { s.turnId = s.pending.chooserId; armClock(s); return; }
  if (s.forced || s.dealQueue.length > 0) { s.turnId = null; s.turnEndsAt = null; return; }
  if (s.deferred && s.deferred.actions.length > 0) {
    s.pending = { action: s.deferred.actions.shift()!, chooserId: s.deferred.chooserId };
    if (s.deferred.actions.length === 0) s.deferred = null;
    s.turnId = s.pending.chooserId;
    armClock(s);
    return;
  }
  s.deferred = null;
  const n = s.players.length;
  const from = s.resume?.kind === 'turn' ? s.resume.fromIdx : s.dealerIdx;
  s.resume = null;
  for (let i = 1; i <= n; i++) {
    const p = s.players[(from + i) % n];
    if (p.status === 'active') { s.turnId = p.id; armClock(s); return; }
  }
  finishRound(s); // unreachable: activePlayers checked above
}

/** True while the host should pace automated flips (initial deal or
 *  a Flip Three sequence) instead of waiting for a decision. */
export function needsStep(s: GameState): boolean {
  return s.phase === 'playing' && !s.pending && (s.dealQueue.length > 0 || !!s.forced);
}

/** One automated flip: the next initial-deal card, or the next card
 *  of a Flip Three sequence. Returns false when a decision is owed. */
export function advance(s: GameState, rng: () => number = Math.random): boolean {
  if (!needsStep(s)) return false;
  if (s.forced) {
    const player = byId(s, s.forced.playerId)!;
    const card = drawCard(s, rng);
    s.forced.remaining -= 1;
    if (card === null) { s.forced = null; finishRound(s); return true; }
    resolveFlip(s, player, card, 'forced');
    if (player.status === 'busted' || s.flip7By) {
      // Held actions die with the bust; Flip 7 ends the round anyway.
      for (const a of s.forced.deferred) s.discard.push(a === 'freeze' ? 'aFreeze' : 'aFlipThree');
      s.forced = null;
    } else if (s.forced.remaining <= 0 && !s.pending) {
      if (s.forced.deferred.length > 0) {
        s.deferred = { chooserId: player.id, actions: [...s.forced.deferred] };
      }
      s.forced = null;
    }
    // If a Second Chance choice interrupted the sequence, `forced`
    // stays alive (remaining may be 0) and resumes after the choice.
    settle(s);
    return true;
  }
  // A player frozen/busted by an action during the deal is out and
  // is not dealt an initial card on top of it.
  let player: Player | undefined;
  while (s.dealQueue.length > 0) {
    const candidate = byId(s, s.dealQueue.shift()!)!;
    if (candidate.status === 'active') { player = candidate; break; }
  }
  if (!player) { settle(s); return true; }
  const card = drawCard(s, rng);
  if (card === null) { finishRound(s); return true; }
  resolveFlip(s, player, card, 'deal');
  settle(s);
  return true;
}

/** Hit: be dealt another card. Only on your offer, no choice owed. */
export function hit(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id || s.pending || s.forced || s.dealQueue.length > 0) return false;
  if (player.status !== 'active') return false;
  s.resume = { kind: 'turn', fromIdx: idxOf(s, player.id) };
  const card = drawCard(s, rng);
  if (card === null) { finishRound(s); return true; }
  resolveFlip(s, player, card, 'hit');
  settle(s);
  return true;
}

/** Stay: bank the line and leave the round. Legal only with a card
 *  in front of you (rulebook). */
export function stay(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turnId !== player.id || s.pending || s.forced || s.dealQueue.length > 0) return false;
  if (player.status !== 'active' || !hasCard(player)) return false;
  player.status = 'stayed';
  emit(s, 'stay', player);
  s.resume = { kind: 'turn', fromIdx: idxOf(s, player.id) };
  settle(s);
  return true;
}

/** Give the pending action card to a legal target. */
export function chooseTarget(s: GameState, player: Player, targetId: string): boolean {
  if (s.phase !== 'playing' || !s.pending || s.pending.chooserId !== player.id) return false;
  const target = eligibleTargets(s).find(p => p.id === targetId);
  if (!target) return false;
  const { action } = s.pending;
  s.pending = null;
  if (action === 'freeze') {
    target.status = 'frozen';
    s.discard.push('aFreeze');
    emit(s, 'freeze', player, { targetId: target.id, targetName: target.name, card: 'aFreeze' });
  } else if (action === 'flipThree') {
    s.discard.push('aFlipThree');
    s.forced = { playerId: target.id, remaining: 3, deferred: [] };
    emit(s, 'flipThree', player, { targetId: target.id, targetName: target.name, card: 'aFlipThree' });
  } else {
    target.secondChance = true;
    emit(s, 'secondChancePass', player, { targetId: target.id, targetName: target.name, card: 'aSecondChance' });
  }
  // A Second Chance choice can interrupt a Flip Three sequence whose
  // flips are already spent: close it out and surface held actions.
  if (s.forced && s.forced.remaining <= 0) {
    const receiver = byId(s, s.forced.playerId)!;
    if (receiver.status !== 'busted' && s.forced.deferred.length > 0) {
      s.deferred = { chooserId: receiver.id, actions: [...s.forced.deferred] };
    } else {
      for (const a of s.forced.deferred) s.discard.push(a === 'freeze' ? 'aFreeze' : 'aFlipThree');
    }
    s.forced = null;
  }
  settle(s);
  return true;
}

function finishRound(s: GameState): void {
  for (const p of s.players) {
    const score = p.status === 'busted'
      ? 0
      : lineScore(p.numbers, p.modifiers) + (s.flip7By === p.id ? FLIP7_BONUS : 0);
    p.lastRoundScore = score;
    p.roundScores.push(score);
    p.total += score;
  }
  s.turnId = null; s.pending = null; s.forced = null; s.deferred = null;
  s.dealQueue = []; s.resume = null; s.turnEndsAt = null;
  const best = Math.max(...s.players.map(p => p.total));
  const leaders = s.players.filter(p => p.total === best);
  if (best >= s.config.target && leaders.length === 1) {
    s.winnerIds = [leaders[0].id];
    s.phase = 'results';
  } else {
    // Includes the tie-at-target case: another round breaks it.
    s.phase = 'roundEnd';
  }
}

/* ---------- defaults (timer / disconnect) ---------- */

/** The sensible default target when a choice is forgotten: Freeze
 *  the biggest active threat, Flip Three the highest bust risk,
 *  pass a spare Second Chance to the least threatening seat. */
export function defaultTarget(s: GameState): Player | null {
  const eligible = eligibleTargets(s);
  if (eligible.length === 0 || !s.pending) return null;
  const { action, chooserId } = s.pending;
  const others = eligible.filter(p => p.id !== chooserId);
  if (action === 'freeze') {
    const pool = others.length ? others : eligible;
    return [...pool].sort((a, b) => lineScore(b.numbers, b.modifiers) - lineScore(a.numbers, a.modifiers))[0];
  }
  if (action === 'flipThree') {
    const pool = others.length ? others : eligible;
    return [...pool].sort((a, b) =>
      b.numbers.length - a.numbers.length ||
      lineScore(b.numbers, b.modifiers) - lineScore(a.numbers, a.modifiers))[0];
  }
  return [...eligible].sort((a, b) => a.total - b.total)[0];
}

/** Forgotten-action default: a real, visible action — Stay and bank
 *  when a card is in front, forced Hit when Stay is illegal, the
 *  default target on an action choice. Never a silent skip. */
export function autoStep(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing') return;
  if (needsStep(s)) { advance(s, rng); return; }
  const p = byId(s, s.turnId);
  if (!p) return;
  if (s.pending) {
    const target = defaultTarget(s);
    if (target) chooseTarget(s, p, target.id);
    return;
  }
  if (hasCard(p)) stay(s, p);
  else hit(s, p, rng);
}

/** A disconnected decision-maker never holds the table. */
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
    numbers: [], modifiers: [], secondChance: false, status: 'active',
    deadCards: [], total: 0, roundScores: [], lastRoundScore: 0,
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

/** Public state: every line is face up in Flip 7, so nothing here is
 *  secret except the deck order (count only) and the set-aside pile
 *  (count only). */
export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, config: s.config,
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    dealerId: s.players[s.dealerIdx]?.id ?? null,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    pending: s.pending ? {
      action: s.pending.action,
      chooserId: s.pending.chooserId,
      chooserName: byId(s, s.pending.chooserId)?.name ?? '',
      eligibleIds: eligibleTargets(s).map(p => p.id),
    } : null,
    dealing: s.dealQueue.length > 0,
    forced: s.forced ? { playerId: s.forced.playerId, remaining: s.forced.remaining } : null,
    flip7By: s.flip7By,
    round: s.round,
    seq: s.seq,
    events: s.events.slice(-40).map(e => ({ ...e })),
    lastEvent: s.events.length ? { ...s.events[s.events.length - 1] } : null,
    winnerIds: [...s.winnerIds],
    winnerNames: s.winnerIds.map(id => byId(s, id)?.name ?? ''),
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      numbers: [...p.numbers],
      modifiers: [...p.modifiers],
      secondChance: p.secondChance,
      status: p.status,
      lineScore: p.status === 'busted' ? 0
        : lineScore(p.numbers, p.modifiers) + (s.flip7By === p.id ? FLIP7_BONUS : 0),
      total: p.total,
      roundScores: [...p.roundScores],
      lastRoundScore: p.lastRoundScore,
    })),
  };
}

/** Private state: Flip 7 has no secret hand; this carries only what
 *  the viewer may do right now. */
export function privateState(s: GameState, me: Player) {
  const deciding = s.phase === 'playing' && s.turnId === me.id && !s.pending
    && !s.forced && s.dealQueue.length === 0 && me.status === 'active';
  return {
    canHit: deciding,
    canStay: deciding && hasCard(me),
    mustChoose: s.phase === 'playing' && s.pending?.chooserId === me.id,
  };
}
