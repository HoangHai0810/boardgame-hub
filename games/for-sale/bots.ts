// Bot brains for For Sale — pure decisions, no timers or transport.
// The host engine (client/src/games/for-sale/hostEngine.ts) calls these
// when a bot owes an action, then runs the result through the same
// validated logic functions a human's tap goes through, so a bot can
// never do anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only what
// its seat could know — the public table, public bids, house/check
// counts, and its OWN money and houses. It never reads another
// player's money, houses or checks. Shuffling everyone else's secrets
// must not change any decision.
//
// Buying: a house is worth roughly its rank — the average check is
// ~7.9, so house h is worth about h/30 × 15.9 in expectation. The bot
// values winning the top house over passing for the lowest remaining,
// caps itself by a per-round budget (money ÷ rounds left, with a
// personality factor), and raises by 1 (sometimes 2 to look keen).
// Selling: match house strength to the checks on offer — a big top
// check deserves a big house, a table of small checks gets the
// smallest house, in between the bot plays the house whose rank in
// hand best matches the best check's rank among all checks.

import { GameState, Player, roundsFor } from './logic';

export type BotAction =
  | { action: 'bid'; amount: number }
  | { action: 'pass' }
  | { action: 'pick'; house: number };

/** Stable per-bot personality 0..1 from the id (aggression). */
function personality(bot: Player): number {
  let h = 0;
  for (let i = 0; i < bot.id.length; i++) h = (h * 31 + bot.id.charCodeAt(i)) >>> 0;
  return (h % 1000) / 1000;
}

/** Expected check value of house h (1–30): linear in rank, mean ~7.9. */
export const houseWorth = (h: number): number => (h / 30) * 15.9;

/** The most this bot will bid in total this round. */
export function botMaxBid(s: GameState, bot: Player): number {
  if (s.tableHouses.length === 0) return 0;
  const top = Math.max(...s.tableHouses);
  const lowest = Math.min(...s.tableHouses);
  const pers = personality(bot);
  // Winning the top house instead of passing for the lowest is worth
  // the difference in expected checks; passing also refunds half, so
  // staying in is cheaper than it looks — value it a bit above par.
  const gain = houseWorth(top) - houseWorth(lowest);
  let cap = gain * (0.85 + pers * 0.5);
  // Budget: spread the remaining bills over the buying rounds left
  // (including this one), keeping a little back for the tie-break.
  const roundsLeft = Math.max(1, roundsFor(s.players.length) - s.roundNo + 1);
  const budget = ((bot.money + bot.bid) / roundsLeft) * (1.15 + pers * 0.7);
  cap = Math.min(cap, budget);
  // A truly great top house (26+) is worth stretching for late.
  if (top >= 26 && roundsLeft <= 2) cap *= 1.35;
  // A weak table is not worth real money.
  if (top <= 10) cap = Math.min(cap, 1);
  return Math.max(0, Math.floor(cap));
}

export function botChooseAction(s: GameState, bot: Player): BotAction | null {
  if (s.phase !== 'playing') return null;
  const pers = personality(bot);
  if (s.stage === 'buy') {
    if (s.turnId !== bot.id || bot.passed) return null;
    const maxBid = botMaxBid(s, bot);
    const nextBid = s.highBid + 1;
    // Can we afford to stay in, and is it worth it? Passing after
    // bidding costs half the bid, so once in, stretch slightly.
    const stretch = bot.bid > 0 ? 1 : 0;
    if (nextBid <= maxBid + stretch && nextBid - bot.bid <= bot.money) {
      // Occasionally jump by 2 when well under the cap (keen signal).
      const jump = pers > 0.66 && nextBid + 1 <= maxBid && nextBid + 1 - bot.bid <= bot.money ? 2 : 1;
      return { action: 'bid', amount: s.highBid + jump };
    }
    // Opening a weak round for free-ish: if nobody has bid and the top
    // house is decent, open at 1 rather than handing it over.
    if (s.highBid === 0 && bot.bid === 0 && bot.money >= 1
      && s.tableHouses.length > 0 && Math.max(...s.tableHouses) >= 14 && pers > 0.3) {
      return { action: 'bid', amount: 1 };
    }
    return { action: 'pass' };
  }
  if (s.stage === 'sell') {
    if (bot.picked !== null || bot.houses.length === 0) return null;
    const hand = [...bot.houses].sort((a, b) => a - b);
    const checks = [...s.tableChecks].sort((a, b) => b - a);
    const best = checks[0] ?? 0;
    const worst = checks[checks.length - 1] ?? 0;
    // All checks are poor: dump the smallest house.
    if (best <= 4) return { action: 'pick', house: hand[0] };
    // A jackpot check is out: contest it with the biggest house,
    // unless our biggest is hopeless (≤10) — then dump the smallest.
    if (best >= 13) {
      return { action: 'pick', house: hand[hand.length - 1] > 10 ? hand[hand.length - 1] : hand[0] };
    }
    // Even the worst check is good: even our smallest house earns, so
    // spend a mid house and keep the top for a later jackpot.
    if (worst >= 9) return { action: 'pick', house: hand[Math.floor(hand.length / 2)] };
    // General case: match quantiles — the best check's percentile
    // among all checks (0..15) against the house's percentile in hand,
    // nudged by personality.
    const target = Math.min(1, Math.max(0, best / 15 + (pers - 0.5) * 0.15));
    let bestHouse = hand[0]; let bestDist = Infinity;
    hand.forEach((h, i) => {
      const q = hand.length === 1 ? 0.5 : i / (hand.length - 1);
      const dist = Math.abs(q - target) + Math.abs(h / 30 - target) * 0.5;
      if (dist < bestDist) { bestDist = dist; bestHouse = h; }
    });
    return { action: 'pick', house: bestHouse };
  }
  return null;
}

/** Bots that owe an action right now: the bid-turn bot, or every bot
 *  that has not picked yet in selling. */
export function botsOwingAction(s: GameState): Player[] {
  if (s.phase !== 'playing') return [];
  if (s.stage === 'buy') {
    const p = s.players.find(x => x.id === s.turnId);
    return p && p.isBot && !p.passed ? [p] : [];
  }
  if (s.stage === 'sell') return s.players.filter(p => p.isBot && p.picked === null);
  return [];
}
