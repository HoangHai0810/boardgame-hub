// Bot brains for Hanabi — pure decisions, no timers or transport.
// The host engine (client/src/games/hanabi/hostEngine.ts) calls these
// when a bot owes an action, then runs the result through the same
// validated logic functions a human's tap goes through, so a bot can
// never do anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only what
// its seat could know — everyone else's hands (public), the stacks, the
// discard pile, the tokens, and the clue MARKS on its own cards. It
// never reads its own hand identities: every decision below is a SLOT
// index derived from marks + public state. Shuffling the bot's own hand
// (keeping the marks) must not change any decision.
//
// Strategy (simple, human-like):
//   1. Play a card known to be playable.
//   2. Discard a card known to be useless.
//   3. Give a clue that marks a playable card or a 5 in someone's hand.
//   4. Discard the oldest card with no marks (never a known 5 first).
//   5. Give any legal clue (information beats a blind play).
//   6. Play the first card (last resort — nearly unreachable, since
//      discarding is legal whenever the clue tokens are below 8).

import {
  GameState, Player, Card, Color, COLORS, isPlayable, legalClues,
  CLUE_TOKENS_MAX,
} from './logic';

export type BotAction =
  | { action: 'play'; slot: number }
  | { action: 'discard'; slot: number }
  | { action: 'clue'; targetId: string; kind: 'color' | 'number'; value: Color | number }
  | { action: 'pass' };

/** A slot is KNOWN playable when its marks prove it: colour + number
 *  both known and the stack wants exactly that number — or the number
 *  is known and EVERY colour's stack wants that number (any colour
 *  works). No guessing: a number known with only one matching colour
 *  is NOT enough, because the card might be another colour. */
export function knownPlayableSlot(s: GameState, bot: Player): number {
  for (let i = 0; i < bot.hand.length; i++) {
    const m = bot.marks[i];
    if (m.color !== undefined && m.number !== undefined) {
      if (s.stacks[m.color] === m.number - 1) return i;
    } else if (m.number !== undefined) {
      if (COLORS.every(c => s.stacks[c] === m.number! - 1)) return i;
    }
  }
  return -1;
}

/** A slot is KNOWN useless when its marks prove the card can never
 *  play: colour + number known and that colour's stack already passed
 *  the number — or the number known and every colour's stack already
 *  passed it. */
export function knownUselessSlot(s: GameState, bot: Player): number {
  for (let i = 0; i < bot.hand.length; i++) {
    const m = bot.marks[i];
    if (m.color !== undefined && m.number !== undefined) {
      if (s.stacks[m.color] >= m.number) return i;
    } else if (m.number !== undefined) {
      if (COLORS.every(c => s.stacks[c] >= m.number!)) return i;
    }
  }
  return -1;
}

/** Score one legal clue from the bot's point of view (other players'
 *  hands are public, so the bot sees exactly what a human would):
 *  +3 per marked card that is playable right now, +2 per marked 5,
 *  −1 per marked card that is neither — plus +2 when the clue lets the
 *  RECEIVER know the card is playable (their marks after this clue
 *  prove it), because a clue nobody can act on is worth far less than
 *  one that unlocks a play on the next turn. Only clues with a
 *  positive score are worth spending a token on. */
export function clueScore(s: GameState, targetId: string, kind: 'color' | 'number', value: Color | number): number {
  const target = s.players.find(p => p.id === targetId);
  if (!target) return -Infinity;
  let score = 0;
  let marked = 0;
  for (let i = 0; i < target.hand.length; i++) {
    const c = target.hand[i];
    const hit = kind === 'color' ? c.color === value : c.number === value;
    if (!hit) continue;
    marked++;
    if (isPlayable(s, c)) score += 3;
    else if (c.number === 5) score += 2;
    else score -= 1;
    // Would the receiver KNOW this card is playable after this clue?
    const m = { ...target.marks[i], [kind]: value } as { color?: Color; number?: number };
    const known = (m.color !== undefined && m.number !== undefined && s.stacks[m.color] === m.number - 1)
      || (m.number !== undefined && COLORS.every(col => s.stacks[col] === m.number! - 1));
    if (known && isPlayable(s, c)) score += 2;
  }
  return marked === 0 ? -Infinity : score;
}

/** The best clue the bot can give (positive score only), or null.
 *  Ties break uniformly at random — never sequentially. */
export function botBestClue(s: GameState, bot: Player, rng: () => number = Math.random): BotAction | null {
  const legal = legalClues(s, bot);
  if (legal.length === 0) return null;
  let best = -Infinity;
  for (const c of legal) best = Math.max(best, clueScore(s, c.targetId, c.kind, c.value));
  if (best <= 0) return null;
  const tied = legal.filter(c => clueScore(s, c.targetId, c.kind, c.value) === best);
  const pick = tied[Math.floor(rng() * tied.length)];
  return { action: 'clue', targetId: pick.targetId, kind: pick.kind, value: pick.value };
}

/** Oldest slot with no marks (draws append, so index 0 is oldest);
 *  never a slot whose number is known to be 5 while an unmarked slot
 *  exists. Falls back to slot 0. */
export function botDiscardSlot(s: GameState, bot: Player, rng: () => number = Math.random): number {
  if (bot.hand.length === 0) return -1;
  const unmarked = bot.hand.map((_, i) => i).filter(i => !bot.marks[i].color && !bot.marks[i].number);
  if (unmarked.length > 0) return unmarked[Math.floor(rng() * unmarked.length)];
  const notFive = bot.hand.map((_, i) => i).filter(i => bot.marks[i].number !== 5);
  if (notFive.length > 0) return notFive[Math.floor(rng() * notFive.length)];
  return 0;
}

/** One full bot decision, in priority order. Returns null only when
 *  the bot has no cards and no clue to give (a pass). */
export function botChooseAction(s: GameState, bot: Player, rng: () => number = Math.random): BotAction | null {
  if (bot.hand.length === 0) {
    const clue = botBestClue(s, bot, rng);
    if (clue) return clue;
    const legal = legalClues(s, bot);
    if (legal.length > 0) {
      const c = legal[Math.floor(rng() * legal.length)];
      return { action: 'clue', targetId: c.targetId, kind: c.kind, value: c.value };
    }
    return { action: 'pass' };
  }
  const playable = knownPlayableSlot(s, bot);
  if (playable >= 0) return { action: 'play', slot: playable };
  const useless = knownUselessSlot(s, bot);
  if (useless >= 0 && s.clueTokens < CLUE_TOKENS_MAX) return { action: 'discard', slot: useless };
  const clue = botBestClue(s, bot, rng);
  if (clue) return clue;
  if (s.clueTokens < CLUE_TOKENS_MAX) return { action: 'discard', slot: botDiscardSlot(s, bot, rng) };
  const legal = legalClues(s, bot);
  if (legal.length > 0) {
    const c = legal[Math.floor(rng() * legal.length)];
    return { action: 'clue', targetId: c.targetId, kind: c.kind, value: c.value };
  }
  return { action: 'play', slot: 0 };
}

/** Every bot that owes an action right now (used by the host engine's
 *  drive step and by the bot probe). */
export function botsOwingAction(s: GameState): Player[] {
  return s.players.filter(p => p.isBot && p.connected && s.phase === 'playing' && s.turnId === p.id);
}

export type { Card };
