// Bot brains for 6 Nimmt! — pure decisions, no timers or transport.
// The host engine (client/src/games/6-nimmt/hostEngine.ts) calls these
// when a bot owes an action, then runs the result through the same
// validated logic functions a human's tap goes through, so a bot can
// never do anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only the
// public record — the four rows, the revealed cards of the turn being
// resolved, points and taken counts — plus its own hand. It never reads
// another player's hand or picked card. A bot picks before the reveal,
// so it cannot know what the others played; its estimate uses only the
// rows as they stand, which is exactly what a human sees when choosing.

import {
  GameState, Player, bullheads, rowBullheads, targetRow, cheapestRow,
  activePlayers,
} from './logic';

/** What a card would cost if it were resolved against the rows as they
 *  stand right now: 0 when it lands safely, the row's bullheads when it
 *  would be the 6th card, the cheapest row's bullheads when it is too
 *  low to join any row. Other players' lower cards may change the rows
 *  before this card resolves — that uncertainty is why the bot prefers
 *  a small gap (a card played close behind a row end is less likely to
 *  be pushed into a full row by an intervening card). */
export function botCardCost(s: GameState, card: number): { cost: number; gap: number } {
  const row = targetRow(s.rows, card);
  if (row < 0) return { cost: rowBullheads(s.rows[cheapestRow(s.rows)]), gap: 0 };
  const last = s.rows[row][s.rows[row].length - 1];
  if (s.rows[row].length >= 5) return { cost: rowBullheads(s.rows[row]), gap: card - last };
  return { cost: 0, gap: card - last };
}

/** Pick a card: cheapest expected cost first; among equally cheap
 *  cards prefer the smallest gap to the target row end; break exact
 *  ties uniformly at random (never sequentially — the Cockroach Poker
 *  p=0.3 sequential tie-break bug must not recur). 15% of the time
 *  pick a random card for variety. */
export function botPickCard(s: GameState, bot: Player, rng: () => number = Math.random): number | null {
  if (bot.hand.length === 0) return null;
  if (bot.hand.length === 1) return bot.hand[0];
  if (rng() < 0.15) return bot.hand[Math.floor(rng() * bot.hand.length)];
  let best = bot.hand[0];
  let bestCost = Infinity;
  let bestGap = Infinity;
  for (const card of bot.hand) {
    const { cost, gap } = botCardCost(s, card);
    if (cost < bestCost || (cost === bestCost && gap < bestGap)) {
      best = card; bestCost = cost; bestGap = gap;
    }
  }
  // Uniform-random tie-break among cards exactly as good as the best.
  const tied = bot.hand.filter(c => {
    const { cost, gap } = botCardCost(s, c);
    return cost === bestCost && gap === bestGap;
  });
  return tied[Math.floor(rng() * tied.length)];
}

/** Which row to take for a low card: the cheapest (the rulebook's own
 *  hint). Ties break uniformly at random. */
export function botChooseRow(s: GameState, bot: Player, rng: () => number = Math.random): number {
  void bot;
  let best = Infinity;
  const costs = s.rows.map(rowBullheads);
  for (const c of costs) if (c < best) best = c;
  const tied = costs.map((c, i) => (c === best ? i : -1)).filter(i => i >= 0);
  return tied[Math.floor(rng() * tied.length)];
}

/** Every bot that owes an action right now (used by the host engine's
 *  drive step and by the bot probe). */
export function botsOwingAction(s: GameState): Player[] {
  return activePlayers(s).filter(p => p.isBot && p.connected);
}
