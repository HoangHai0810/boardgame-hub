// Bot brains for Skull — pure decisions, no timers or transport. The
// host engine (client/src/games/skull/hostEngine.ts) calls these when a
// bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only the
// public record — stack COUNTS, revealed discs, bids, who passed, points,
// eliminations — plus its own hand and its own stack (it placed those
// discs itself, so it knows what they are). It never reads another
// player's stack kinds or hand. Skull has almost no public signal about
// an opponent's top disc (placement is a free choice, not a draw), so
// the bots are deliberately simple: they bid from their own stack plus
// a fixed 0.6 prior per opponent disc, and flip opponent stacks in
// random order. There is no cross-round memory to keep — nothing public
// predicts the next top disc.

import {
  GameState, Player, Disc, totalDiscs, legalFlipTargets, activePlayers,
} from './logic';

const myStack = (s: GameState, bot: Player): Disc[] => s.stacks[bot.id] ?? [];
const myRosesOnTable = (s: GameState, bot: Player) =>
  myStack(s, bot).filter(d => d.kind === 'rose').length;
const myTopKind = (s: GameState, bot: Player) => {
  const st = myStack(s, bot);
  return st.length ? st[st.length - 1].kind : null;
};
const handRose = (bot: Player) => bot.hand.find(d => d.kind === 'rose');
const handSkull = (bot: Player) => bot.hand.find(d => d.kind === 'skull');

/** The bot's honest estimate of how many discs it could flip safely:
 *  its own roses on the table (known) + 0.6 per opponent disc (prior:
 *  most players ante and add roses more often than skulls). */
export function botEstimate(s: GameState, bot: Player): number {
  const total = totalDiscs(s);
  const others = total - myStack(s, bot).length;
  const est = myRosesOnTable(s, bot) + Math.round(0.6 * others);
  return Math.max(1, Math.min(total, est));
}

/** A bid to open (or raise to): the estimate, with a 15% bluff +1. */
export function botBidAmount(s: GameState, bot: Player, rng: () => number = Math.random): number {
  const total = totalDiscs(s);
  let amount = botEstimate(s, bot);
  if (rng() < 0.15 && amount < total) amount += 1;
  return Math.max(1, Math.min(total, amount));
}

/* ---------------- 1. ante ---------------- */

/** Ante: a rose 65% of the time, a skull 35% (a skull ante baits the
 *  table into challenging you). One disc left means no choice. */
export function botAnte(s: GameState, bot: Player, rng: () => number = Math.random): Disc | null {
  if (bot.hand.length === 0) return null;
  if (bot.hand.length === 1) return bot.hand[0];
  const rose = handRose(bot);
  const skull = handSkull(bot);
  if (!rose) return skull ?? null;
  if (!skull) return rose;
  return rng() < 0.65 ? rose : skull;
}

/* ---------------- 2. place or challenge ---------------- */

export type BotPlaceDecision =
  | { kind: 'place'; discId: string }
  | { kind: 'challenge'; amount: number };

export function botPlaceDecision(s: GameState, bot: Player, rng: () => number = Math.random): BotPlaceDecision {
  if (bot.hand.length === 0) {
    return { kind: 'challenge', amount: botBidAmount(s, bot, rng) };
  }
  const top = myTopKind(s, bot);
  const rose = handRose(bot);
  const skull = handSkull(bot);
  const r = rng();
  if (top === 'skull') {
    // My top disc is a skull: bury it under a rose when I can (60%),
    // otherwise challenge and hope someone else takes the bait.
    if (rose && r < 0.6) return { kind: 'place', discId: rose.id };
    return { kind: 'challenge', amount: botBidAmount(s, bot, rng) };
  }
  // My top disc is a rose (or the stack is empty — the ante already
  // happened, so a top exists): mostly add another rose, sometimes
  // bluff a skull on top, sometimes open the bidding.
  if (rose && r < 0.72) return { kind: 'place', discId: rose.id };
  if (skull && r < 0.87) return { kind: 'place', discId: skull.id };
  if (r < 0.94) return { kind: 'challenge', amount: botBidAmount(s, bot, rng) };
  if (rose) return { kind: 'place', discId: rose.id };
  return { kind: 'challenge', amount: botBidAmount(s, bot, rng) };
}

/* ---------------- 3. raise or pass ---------------- */

export function botBidRespond(s: GameState, bot: Player, rng: () => number = Math.random): 'raise' | 'pass' {
  const bid = s.bid;
  if (!bid || bid.bidderId === bot.id) return 'pass';
  const total = totalDiscs(s);
  if (bid.amount >= total) return 'pass'; // nothing left to raise to
  const est = botEstimate(s, bot);
  if (bid.amount >= est) {
    // Above my honest estimate: only a rare bluff-raise.
    return rng() < 0.1 ? 'raise' : 'pass';
  }
  // Below my estimate: raise to the estimate most of the time.
  return rng() < 0.75 ? 'raise' : 'pass';
}

/** The amount a raising bot bids: its estimate (never above the total). */
export function botRaiseAmount(s: GameState, bot: Player, rng: () => number = Math.random): number {
  const bid = s.bid;
  const total = totalDiscs(s);
  if (!bid) return botBidAmount(s, bot, rng);
  const est = botEstimate(s, bot);
  return Math.max(bid.amount + 1, Math.min(total, est));
}

/* ---------------- 4. flip ---------------- */

/** Which stack to flip: my own first (the engine enforces this), then
 *  a random opponent stack — no public tell distinguishes them. */
export function botFlipTarget(s: GameState, bot: Player, rng: () => number = Math.random): string | null {
  const targets = legalFlipTargets(s);
  if (!targets.length) return null;
  return targets[Math.floor(rng() * targets.length)];
}

/* ---------------- 5. choose a disc to lose ---------------- */

/** I hit my own skull: lose a rose when I have one (keep the skull
 *  for future bluffs); otherwise the skull itself. */
export function botChooseLose(s: GameState, bot: Player): string | null {
  const rose = handRose(bot);
  if (rose) return rose.id;
  return bot.hand[0]?.id ?? null;
}

/** Every bot that owes an action right now (used by the host engine's
 *  drive step and by the bot probe). */
export function botsOwingAction(s: GameState): Player[] {
  return activePlayers(s).filter(p => p.isBot && p.connected);
}
