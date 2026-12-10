// Dixit — rules engine. One source of truth for the game's rules, used
// by the browser host (client/src/games/dixit/hostEngine.ts). The
// dedicated Socket.IO server does NOT run this game (GAME_NOT_SUPPORTED);
// the public MQTT/PeerJS transports use the browser host engine.
//
// Dixit, Jean-Louis Roubira, Libellud 2008 / 2021 Refresh. Rules
// re-verified 2026-12-10 against the current Libellud 2021 Refresh
// rulebook (via Wikipedia + pickmeupgame + studboards + howtoplaygames,
// all following that rulebook). 3–8 players. Each round one player is
// the storyteller: they pick a card from their hand and give a clue
// (a word, a sentence, a sound — on the web: typed text). Every other
// player hands in one card that fits the clue (two cards each in a
// 3-player game, so 5 cards are on display). The storyteller shuffles
// them, lays them face up in numbered slots, and everyone except the
// storyteller secretly votes for the card they think is the
// storyteller's. Scoring: if some but not all guess correctly, the
// storyteller and each correct guesser score 3; if everyone or nobody
// guesses correctly, the storyteller scores 0 and every other player
// scores 2. On top of that, every player except the storyteller scores
// 1 point per vote their own submitted card attracted. Played cards
// are discarded, hands are refilled (draw 1; in a 3-player game the
// storyteller draws 1 and the others draw 2), and if the draw pile
// runs short the discards are shuffled into a new draw pile — running
// out does NOT end the game. The storyteller passes to the left. At
// the end of any turn where someone has reached 30 points the game
// ends; the highest total wins and ties share the victory.
//
// V1 deck: 48 AI-painted cards (games/dixit/cards.ts) instead of the
// official 84 — a content limit, not a rules change; the Refresh
// reshuffle rule is what makes a 48-card deck play full games.
import { CARDS, CARD_BY_ID } from './cards';

export interface Card { id: string }

export type Phase = 'lobby' | 'playing' | 'results';
export type Stage = 'clue' | 'submit' | 'vote' | 'reveal';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
/** Cards in the v1 deck (official box: 84). */
export const DECK_SIZE = 48;
/** Cards dealt at 4–8 players; 7 at exactly 3 players (official). */
export const HAND_SIZE = 6;
export const HAND_SIZE_3P = 7;
/** Cards each non-storyteller submits; 2 at exactly 3 players. */
export const SUBMIT_COUNT = 1;
export const SUBMIT_COUNT_3P = 2;
/** Official target score (lobby can pick 20 / 30 / 40). */
export const DEFAULT_TARGET = 30;
/** Seconds the reveal screen lingers before the next round starts. */
export const REVEAL_SECONDS = 12;

export interface Config {
  turnSeconds: 0 | 60 | 90 | 120;
  targetScore: 20 | 30 | 40;
}
export const DEFAULT_CONFIG: Config = { turnSeconds: 0, targetScore: DEFAULT_TARGET };

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  isBot?: boolean;
  hand: Card[];
  score: number;
}

export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface TableSlot {
  slot: number;
  cardId: string;
  /** SECRET until the reveal: who submitted this card. */
  ownerId: string;
}

export interface RoundGain {
  playerId: string;
  name: string;
  points: number;
  /** Guessed the storyteller's card (or is the storyteller, when some-but-not-all guessed). */
  correct: boolean;
  /** Votes attracted by this player's own submitted card(s). */
  decoyVotes: number;
}

export interface RoundRecord {
  round: number;
  storytellerId: string;
  storytellerName: string;
  clue: string;
  storytellerCardId: string;
  /** Table with owners — public only AFTER the reveal. */
  table: { slot: number; cardId: string; ownerId: string; ownerName: string; votes: number }[];
  gains: RoundGain[];
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  stage: Stage | null;
  config: Config;
  players: Player[];
  deck: Card[];
  discard: Card[];
  storytellerId: string | null;
  /** The clue for this round (null until the storyteller gives it). */
  clue: string | null;
  /** SECRET until the reveal: the storyteller's own card. */
  storytellerCardId: string | null;
  table: TableSlot[];
  /** playerId -> card ids they submitted this round (face down). */
  submissions: Record<string, string[]>;
  /** playerId -> slot they voted for. SECRET until the reveal. */
  votes: Record<string, number>;
  lastRound: RoundRecord | null;
  /** Someone reached the target score this round: the next continue
   *  ends the game instead of starting a new round. */
  ending: boolean;
  roundNo: number;
  rounds: RoundRecord[];
  winnerIds: string[];
  /** The player who must act now (storyteller in clue/reveal; null in
   *  submit/vote where several players owe an action at once). */
  turnId: string | null;
  turnEndsAt: number | null;
  chat: ChatMsg[];
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', stage: null, config: { ...DEFAULT_CONFIG },
    players: [], deck: [], discard: [], storytellerId: null, clue: null,
    storytellerCardId: null, table: [], submissions: {}, votes: {},
    lastRound: null, ending: false, roundNo: 0, rounds: [], winnerIds: [],
    turnId: null, turnEndsAt: null, chat: [],
  };
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);
const connectedPlayers = (s: GameState) => s.players.filter(p => p.connected);
const isActive = (p?: Player | null) => !!p && p.connected;
/** Hand size for this table (7 at exactly 3 players, 6 otherwise). */
export function handSizeFor(n: number): number { return n === 3 ? HAND_SIZE_3P : HAND_SIZE; }
/** Cards each non-storyteller submits (2 at exactly 3 players). */
export function submitCountFor(n: number): number { return n === 3 ? SUBMIT_COUNT_3P : SUBMIT_COUNT; }
/** Players who still owe a submission this round. */
export function pendingSubmitters(s: GameState): Player[] {
  return s.players.filter(p => p.id !== s.storytellerId && p.connected && !s.submissions[p.id]);
}
/** Players who still owe a vote this round. */
export function pendingVoters(s: GameState): Player[] {
  return s.players.filter(p => p.id !== s.storytellerId && p.connected && s.votes[p.id] === undefined);
}

function armClock(s: GameState, seconds?: number): void {
  const sec = seconds ?? s.config.turnSeconds;
  s.turnEndsAt = sec > 0 ? Date.now() + sec * 1000 : null;
}

/** Can the game start? 3–8 players, all connected (bots count). */
export function startError(s: GameState): 'needPlayers' | null {
  if (connectedPlayers(s).length < MIN_PLAYERS) return 'needPlayers';
  return null;
}

function buildDeck(): Card[] {
  return CARDS.map(c => ({ id: c.id }));
}

export function startGame(s: GameState, rng: () => number = Math.random): void {
  const deck = shuffle(buildDeck(), rng);
  const ps = connectedPlayers(s);
  const handSize = handSizeFor(ps.length);
  for (const p of ps) { p.hand = []; p.score = 0; }
  for (let i = 0; i < handSize; i++) {
    for (const p of ps) { const c = deck.pop(); if (c) p.hand.push(c); }
  }
  s.deck = deck;
  s.discard = [];
  s.rounds = [];
  s.lastRound = null;
  s.ending = false;
  s.roundNo = 1;
  s.winnerIds = [];
  s.clue = null;
  s.storytellerCardId = null;
  s.table = [];
  s.submissions = {};
  s.votes = {};
  s.phase = 'playing';
  s.stage = 'clue';
  s.storytellerId = ps[Math.floor(rng() * ps.length)].id;
  s.turnId = s.storytellerId;
  armClock(s);
}

/** Draw one card for a player, reshuffling the discard pile into the
 *  draw pile when it runs short (2021 Refresh rule — running out
 *  never ends the game). Returns false when no card exists anywhere. */
function drawOne(s: GameState, p: Player, rng: () => number): boolean {
  if (s.deck.length === 0) {
    if (s.discard.length === 0) return false;
    s.deck = shuffle(s.discard.splice(0), rng);
  }
  const c = s.deck.pop();
  if (!c) return false;
  p.hand.push(c);
  return true;
}

/** Refill every hand after a round (draw 1; at 3 players the
 *  storyteller draws 1 and the others draw 2). */
function refillHands(s: GameState, rng: () => number): void {
  const handSize = handSizeFor(s.players.length);
  for (const p of s.players) {
    const want = handSize - p.hand.length;
    for (let i = 0; i < want; i++) drawOne(s, p, rng);
  }
}

function endGame(s: GameState): void {
  const top = Math.max(...s.players.map(p => p.score));
  s.winnerIds = s.players.filter(p => p.score === top).map(p => p.id);
  s.phase = 'results';
  s.stage = null;
  s.turnId = null;
  s.turnEndsAt = null;
}

/** Score the round now that every vote is in, move the table to the
 *  discard pile, and open the reveal stage (or the results). */
function scoreRound(s: GameState): void {
  const storyteller = byId(s, s.storytellerId);
  if (!storyteller || !s.clue || !s.storytellerCardId) return;
  const storySlot = s.table.find(t => t.ownerId === s.storytellerId);
  const voters = s.players.filter(p => p.id !== s.storytellerId);
  const votesForStory = storySlot
    ? voters.filter(p => s.votes[p.id] === storySlot.slot).length
    : 0;
  const someButNotAll = votesForStory > 0 && votesForStory < voters.length;
  const gains: RoundGain[] = [];
  const gainOf = (p: Player): RoundGain => {
    let g = gains.find(x => x.playerId === p.id);
    if (!g) { g = { playerId: p.id, name: p.name, points: 0, correct: false, decoyVotes: 0 }; gains.push(g); }
    return g;
  };
  // Decoy points first: +1 per vote on your own submitted card(s).
  for (const v of voters) {
    const slot = s.votes[v.id];
    const t = s.table.find(x => x.slot === slot);
    if (t && t.ownerId !== s.storytellerId) {
      const owner = byId(s, t.ownerId);
      if (owner) gainOf(owner).decoyVotes += 1;
    }
  }
  if (someButNotAll) {
    gainOf(storyteller).points += 3;
    gainOf(storyteller).correct = true;
    for (const v of voters) {
      if (storySlot && s.votes[v.id] === storySlot.slot) {
        gainOf(v).points += 3;
        gainOf(v).correct = true;
      }
    }
  } else {
    // Everyone or nobody found it: storyteller 0, every other player 2.
    for (const v of voters) gainOf(v).points += 2;
  }
  for (const g of gains) {
    g.points += g.decoyVotes;
    const p = byId(s, g.playerId);
    if (p) p.score += g.points;
  }
  const record: RoundRecord = {
    round: s.roundNo,
    storytellerId: storyteller.id,
    storytellerName: storyteller.name,
    clue: s.clue,
    storytellerCardId: s.storytellerCardId,
    table: s.table.map(t => ({
      slot: t.slot, cardId: t.cardId, ownerId: t.ownerId,
      ownerName: byId(s, t.ownerId)?.name ?? '',
      votes: voters.filter(p => s.votes[p.id] === t.slot).length,
    })),
    gains: gains.filter(g => g.points > 0),
  };
  s.rounds.push(record);
  s.lastRound = record;
  s.discard.push(...s.table.map(t => ({ id: t.cardId })));
  s.table = [];
  s.ending = s.players.some(p => p.score >= s.config.targetScore);
  s.stage = 'reveal';
  s.turnId = s.storytellerId;
  // The reveal always auto-advances, even with the turn timer off.
  s.turnEndsAt = Date.now() + REVEAL_SECONDS * 1000;
}

/** Start the next round: refill hands, pass the storyteller left to
 *  the next connected player. */
function nextRound(s: GameState, rng: () => number = Math.random): void {
  refillHands(s, rng);
  const ps = s.players;
  const cur = ps.findIndex(p => p.id === s.storytellerId);
  let next = ps[(cur + 1) % ps.length];
  for (let i = 0; i < ps.length; i++) {
    const cand = ps[(cur + 1 + i) % ps.length];
    if (cand.connected) { next = cand; break; }
  }
  s.storytellerId = next.id;
  s.clue = null;
  s.storytellerCardId = null;
  s.table = [];
  s.submissions = {};
  s.votes = {};
  s.lastRound = null;
  s.roundNo += 1;
  s.stage = 'clue';
  s.turnId = next.id;
  armClock(s);
}

/** Advance out of the reveal: end the game if someone reached the
 *  target score, else start the next round. Used by continueRound
 *  (storyteller's button) and by the reveal timer (autoStep) alike —
 *  the timer path must work even when the storyteller disconnected,
 *  so it takes no player. */
export function advanceFromReveal(s: GameState, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'reveal') return false;
  if (s.ending) { endGame(s); return true; }
  nextRound(s, rng);
  return true;
}

/** Advance out of the reveal: end the game if someone reached the
 *  target score, else start the next round. Only the storyteller (or
 *  the reveal timer) may call this. */
export function continueRound(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.stage !== 'reveal') return false;
  if (s.turnId !== player.id || !isActive(player)) return false;
  return advanceFromReveal(s, rng);
}

/** The storyteller disconnected before giving a clue: pass the role
 *  to the next connected player (no card was picked yet, so nothing
 *  is lost). Returns false when the current storyteller is still
 *  connected or the stage is not clue. */
export function skipStoryteller(s: GameState): boolean {
  if (s.phase !== 'playing' || s.stage !== 'clue') return false;
  const cur = byId(s, s.storytellerId);
  if (cur && cur.connected) return false;
  const ps = s.players;
  const idx = ps.findIndex(p => p.id === s.storytellerId);
  for (let i = 1; i <= ps.length; i++) {
    const cand = ps[(idx + i) % ps.length];
    if (cand.connected) {
      s.storytellerId = cand.id;
      s.turnId = cand.id;
      armClock(s);
      return true;
    }
  }
  return false;
}

/* ---------- round actions ---------- */

/** Clue: the storyteller picks one card from their hand and gives a
 *  clue (1–80 characters of text). */
export function clue(s: GameState, player: Player, cardId: string, text: string): boolean {
  if (s.phase !== 'playing' || s.stage !== 'clue') return false;
  if (s.turnId !== player.id || s.storytellerId !== player.id || !isActive(player)) return false;
  const clean = String(text ?? '').replace(/[<>]/g, '').trim();
  if (clean.length < 1 || clean.length > 80) return false;
  const i = player.hand.findIndex(c => c.id === cardId);
  if (i < 0) return false;
  const [card] = player.hand.splice(i, 1);
  s.storytellerCardId = card.id;
  s.clue = clean;
  s.stage = 'submit';
  s.turnId = null;
  armClock(s);
  return true;
}

/** Submit: a non-storyteller hands in card(s) that fit the clue —
 *  1 card, or 2 cards in a 3-player game. Face down: only the fact
 *  that they submitted is public. */
export function submit(s: GameState, player: Player, cardIds: string[]): boolean {
  if (s.phase !== 'playing' || s.stage !== 'submit') return false;
  if (player.id === s.storytellerId || !isActive(player)) return false;
  if (s.submissions[player.id]) return false;
  const want = submitCountFor(s.players.length);
  if (!Array.isArray(cardIds) || cardIds.length !== want) return false;
  if (new Set(cardIds).size !== cardIds.length) return false;
  for (const id of cardIds) if (!player.hand.some(c => c.id === id)) return false;
  const taken: Card[] = [];
  for (const id of cardIds) {
    const i = player.hand.findIndex(c => c.id === id);
    taken.push(player.hand.splice(i, 1)[0]);
  }
  s.submissions[player.id] = taken.map(c => c.id);
  if (pendingSubmitters(s).length === 0) {
    // Everyone submitted: shuffle the storyteller's card in with the
    // submissions and lay the table face up in numbered slots.
    const all: { cardId: string; ownerId: string }[] = [
      { cardId: s.storytellerCardId!, ownerId: s.storytellerId! },
    ];
    for (const [pid, ids] of Object.entries(s.submissions)) {
      for (const id of ids) all.push({ cardId: id, ownerId: pid });
    }
    shuffle(all);
    s.table = all.map((t, i) => ({ slot: i + 1, cardId: t.cardId, ownerId: t.ownerId }));
    s.stage = 'vote';
    s.turnId = null;
    armClock(s);
  }
  return true;
}

/** Vote: a non-storyteller secretly picks the slot they think holds
 *  the storyteller's card. Never their own card. */
export function vote(s: GameState, player: Player, slot: number): boolean {
  if (s.phase !== 'playing' || s.stage !== 'vote') return false;
  if (player.id === s.storytellerId || !isActive(player)) return false;
  if (s.votes[player.id] !== undefined) return false;
  const t = s.table.find(x => x.slot === slot);
  if (!t) return false;
  if (t.ownerId === player.id) return false;
  s.votes[player.id] = slot;
  if (pendingVoters(s).length === 0) scoreRound(s);
  return true;
}

/** Diacritic-insensitive word match between a clue and a card's tags:
 *  how well a picture fits a clue. 0 = no shared word. Shared by the
 *  timeout defaults (autoStep) and the bot brains (bots.ts) so both
 *  "see" a picture the same way. */
export function tagMatchScore(cardId: string, clue: string, lang: 'vi' | 'en'): number {
  const card = CARD_BY_ID[cardId];
  if (!card || !clue) return 0;
  const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ');
  const clueWords = new Set(norm(clue).split(/\s+/).filter(Boolean));
  if (!clueWords.size) return 0;
  const tags = lang === 'vi' ? card.tagsVi : card.tagsEn;
  let score = 0;
  for (const tag of tags) {
    for (const w of norm(tag).split(/\s+/).filter(Boolean)) {
      if (clueWords.has(w)) score += 1;
    }
  }
  return score;
}

/** Best-scoring item, ties broken uniformly at random (a sequential
 *  "replace with p" tie-break silently biases toward the last item —
 *  the Cockroach Poker bot bug of 2026-12-09). */
export function bestByScore<T>(items: T[], score: (x: T) => number, rng: () => number): T | null {
  let best = -1;
  const tied: T[] = [];
  for (const it of items) {
    const sc = score(it);
    if (sc > best) { best = sc; tied.length = 0; tied.push(it); }
    else if (sc === best) tied.push(it);
  }
  return tied.length ? tied[Math.floor(rng() * tied.length)] : null;
}
export function autoStep(s: GameState, rng: () => number = Math.random, lang: 'vi' | 'en' = 'vi', onlyId?: string): void {
  if (s.phase !== 'playing' || !s.stage) return;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  if (s.stage === 'clue') {
    const p = byId(s, s.turnId);
    if (!p || p.hand.length === 0) return;
    if (onlyId && p.id !== onlyId) return;
    const card = pick(p.hand);
    const tags = CARD_BY_ID[card.id] ? (lang === 'vi' ? CARD_BY_ID[card.id].tagsVi : CARD_BY_ID[card.id].tagsEn) : [];
    const text = tags.length ? pick(tags) : '…';
    clue(s, p, card.id, text);
    return;
  }
  if (s.stage === 'submit') {
    // Default each pending submitter in turn: the card(s) whose tags
    // best match the clue (ties random — a no-match hand degrades to
    // a uniform random pick via bestByScore).
    const want = submitCountFor(s.players.length);
    for (const p of pendingSubmitters(s)) {
      if (onlyId && p.id !== onlyId) continue;
      const pool = [...p.hand];
      const ids: string[] = [];
      for (let k = 0; k < want && pool.length; k++) {
        const best = bestByScore(pool, c => tagMatchScore(c.id, s.clue ?? '', lang), rng);
        if (!best) break;
        ids.push(best.id);
        pool.splice(pool.indexOf(best), 1);
      }
      if (ids.length === want) submit(s, p, ids);
    }
    return;
  }
  if (s.stage === 'vote') {
    for (const p of pendingVoters(s)) {
      if (onlyId && p.id !== onlyId) continue;
      const candidates = s.table.filter(t => t.ownerId !== p.id);
      const best = bestByScore(candidates, t => tagMatchScore(t.cardId, s.clue ?? '', lang), rng);
      if (best) vote(s, p, best.slot);
    }
    return;
  }
  if (s.stage === 'reveal') {
    advanceFromReveal(s, rng);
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
    hand: [], score: 0,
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

/** Public state: NEVER carries any player's hand, the storyteller's
 *  card before the reveal, who owns a table card before the reveal,
 *  or any vote before the reveal. The table cards ARE public once
 *  laid face up (everyone sees the pictures); only their owners are
 *  secret. Submitted/voted flags are public (the table sees who is
 *  done — the green tick). */
export function publicState(s: GameState) {
  const tablePublic = s.stage === 'vote' || s.stage === 'reveal'
    ? s.table.map(t => ({
      slot: t.slot, cardId: t.cardId,
      ownerId: s.stage === 'reveal' ? t.ownerId : null,
      ownerName: s.stage === 'reveal' ? (byId(s, t.ownerId)?.name ?? '') : null,
      votes: s.stage === 'reveal'
        ? s.players.filter(p => s.votes[p.id] === t.slot).length
        : 0,
    }))
    : [];
  return {
    roomCode: s.roomCode, phase: s.phase, stage: s.stage, config: s.config,
    turnId: s.turnId,
    turnName: byId(s, s.turnId)?.name ?? null,
    storytellerId: s.storytellerId,
    storytellerName: byId(s, s.storytellerId)?.name ?? null,
    clue: s.clue,
    table: tablePublic,
    submittedIds: Object.keys(s.submissions),
    votedIds: Object.keys(s.votes),
    submitCount: submitCountFor(s.players.length),
    handSize: handSizeFor(s.players.length),
    roundNo: s.roundNo,
    rounds: s.rounds.map(r => ({ ...r, table: r.table.map(t => ({ ...t })), gains: r.gains.map(g => ({ ...g })) })),
    lastRound: s.lastRound ? {
      ...s.lastRound,
      table: s.lastRound.table.map(t => ({ ...t })),
      gains: s.lastRound.gains.map(g => ({ ...g })),
    } : null,
    ending: s.ending,
    winnerIds: [...s.winnerIds],
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost,
      connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length, score: p.score,
      submitted: !!s.submissions[p.id],
      voted: s.votes[p.id] !== undefined,
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    /** My own hand (card ids) — nobody else's. */
    hand: me.hand.map(c => ({ id: c.id })),
    /** The card(s) I submitted this round (face down to the table). */
    mySubmitted: s.submissions[me.id] ? [...s.submissions[me.id]] : [],
    /** The slot I voted for (secret until the reveal). */
    myVote: s.votes[me.id] ?? null,
    /** My storyteller card, once I have picked it. */
    myStorytellerCard: me.id === s.storytellerId ? s.storytellerCardId : null,
    isStoryteller: me.id === s.storytellerId,
  };
}
