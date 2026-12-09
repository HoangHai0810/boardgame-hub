// Bot brains for Cockroach Poker — pure decisions, no timers or
// transport. The host engine (client/src/games/cockroach-poker/
// hostEngine.ts) calls these when a bot owes an action, then runs the
// result through the same validated logic functions a human's tap goes
// through, so a bot can never do anything a player in its seat
// couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only the
// public record — face-up displays, the claim, the pass chain, hand
// counts — plus its own hand, plus the kind of a card it has peeked at
// this chain (exactly what a human in its seat would know after
// peeking). It never reads another player's hand, the set-aside cards,
// or the kind of a card it has not peeked at. Its judge/peek decision
// is made BEFORE peeking, from the public counts and its own hand.

import {
  GameState, Player, Card, Creature, CREATURES,
  displayCount, unseenPlayers,
} from './logic';

const totalHands = (s: GameState) =>
  s.players.reduce((n, p) => n + p.hand.length, 0);

/** The bot's honest estimate that the current claim is true: copies of
 *  the claimed creature still unaccounted for (8 minus the ones face up
 *  on every display minus the ones in my own hand) over all cards whose
 *  owner is unknown (everyone's hands + the card in transit). */
export function botClaimProbability(s: GameState, bot: Player): number {
  if (!s.current) return 0.5;
  const claim = s.current.claim;
  let visible = 0;
  for (const p of s.players) visible += displayCount(s, p.id, claim);
  const inMyHand = bot.hand.filter(c => c.kind === claim).length;
  const remaining = Math.max(0, 8 - visible - inMyHand);
  const unknown = Math.max(1, totalHands(s) + 1);
  return remaining / unknown;
}

/* ---------------- 1. offer ---------------- */

export interface BotOffer {
  cardId: string;
  targetId: string;
  claim: Creature;
}

/** Offer: pick the hand card whose creature the most dangerous
 *  opponent already displays (push them toward 4), pass to that
 *  opponent, and claim the true creature 55% of the time. Ties for the
 *  most dangerous opponent are broken uniformly at random — a
 *  sequential "replace with p=0.3" tie-break silently biased the pick
 *  toward the last player in the list, so bots almost never targeted
 *  the human host (first in the list) and the human never received a
 *  card in two full browser games. */
export function botOffer(s: GameState, bot: Player, rng: () => number = Math.random): BotOffer | null {
  if (bot.hand.length === 0) return null;
  // Best danger first, then a uniform pick among all (card, target)
  // pairs that reach it.
  let maxDanger = -1;
  const best: { card: Card; target: Player; danger: number }[] = [];
  for (const card of bot.hand) {
    for (const p of s.players) {
      if (p.id === bot.id) continue;
      const danger = displayCount(s, p.id, card.kind);
      if (danger > maxDanger) { maxDanger = danger; best.length = 0; best.push({ card, target: p, danger }); }
      else if (danger === maxDanger) best.push({ card, target: p, danger });
    }
  }
  if (!best.length) return null;
  const pick = best[Math.floor(rng() * best.length)];
  const claim: Creature = rng() < 0.55
    ? pick.card.kind
    : CREATURES[Math.floor(rng() * CREATURES.length)];
  return { cardId: pick.card.id, targetId: pick.target.id, claim };
}

/* ---------------- 2. judge or peek ---------------- */

export type BotDecide = { kind: 'judge'; guess: boolean } | { kind: 'peek' };

/** Decide (before peeking — the bot does NOT know the card yet):
 *  - I already display 3 of the claimed creature: judge "true" — the
 *    safe play (if the claim is true the giver takes it; if false I
 *    take a card of another creature, which cannot complete my 4-set
 *    of the claimed one).
 *  - The claim looks like a bluff (P < 0.35): judge "false".
 *  - The claim looks true (P > 0.65): judge "true".
 *  - Otherwise uncertain: peek and pass on when someone is left
 *    unseen, else judge by the estimate. */
export function botDecide(s: GameState, bot: Player, rng: () => number = Math.random): BotDecide {
  if (!s.current) return { kind: 'judge', guess: rng() < 0.5 };
  const claim = s.current.claim;
  if (displayCount(s, bot.id, claim) >= 3) return { kind: 'judge', guess: true };
  const p = botClaimProbability(s, bot);
  if (p < 0.35) return { kind: 'judge', guess: false };
  if (p > 0.65) return { kind: 'judge', guess: true };
  if (unseenPlayers(s).length > 0) return { kind: 'peek' };
  return { kind: 'judge', guess: p >= 0.5 };
}

/* ---------------- 3. pass on (after peeking) ---------------- */

export interface BotPassOn { targetId: string; claim: Creature; }

/** Pass on: the bot has peeked, so it knows the true kind. Pass to
 *  the player who already displays the most of that creature, and
 *  claim the true creature half the time (the other half it bluffs a
 *  random creature — a lie the next judge has to catch). */
export function botPassOn(s: GameState, bot: Player, privKind: Creature | null, rng: () => number = Math.random): BotPassOn | null {
  const unseen = unseenPlayers(s);
  if (!unseen.length) return null;
  let target = unseen[Math.floor(rng() * unseen.length)];
  if (privKind) {
    // Uniform pick among the unseen players displaying the most of
    // the true kind (same tie-break fix as botOffer: a sequential
    // "replace with p=0.3" biased the pick toward the last player).
    let best = -1;
    const tied: Player[] = [];
    for (const p of unseen) {
      const d = displayCount(s, p.id, privKind);
      if (d > best) { best = d; tied.length = 0; tied.push(p); }
      else if (d === best) tied.push(p);
    }
    if (tied.length) target = tied[Math.floor(rng() * tied.length)];
  }
  const claim: Creature = privKind && rng() < 0.5
    ? privKind
    : CREATURES[Math.floor(rng() * CREATURES.length)];
  return { targetId: target.id, claim };
}

/** Every bot that owes an action right now (used by the host engine's
 *  drive step and by the bot probe). */
export function botsOwingAction(s: GameState): Player[] {
  return s.players.filter(p => p.isBot && p.connected);
}
