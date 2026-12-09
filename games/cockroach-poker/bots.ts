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

/** The opponent this bot just played a round against: the most
 *  recent round where the bot was the giver or the judge. The taker
 *  of a round opens the next one, so without this the table falls
 *  into a self-feeding An↔Chi loop — the two players with the most
 *  face-up cards keep passing to each other (danger-maximising
 *  picks the same target both ways) while the rest of the table
 *  never receives a card: 25 of 26 rounds in one real solo game,
 *  127/200 simulated games with a same-pair run ≥ 10 rounds. */
function lastRoundPartner(s: GameState, bot: Player): string | null {
  for (let i = s.rounds.length - 1; i >= 0; i--) {
    const r = s.rounds[i];
    if (r.giverId === bot.id) return r.judgeId;
    if (r.judgeId === bot.id) return r.giverId;
  }
  return null;
}

/** Last round index in which a player received the card being
 *  passed — as the first recipient of an offer, a pass-on recipient
 *  in the chain, or the judge. -1 if never. Derived from the public
 *  rounds record, so the bot reads nothing hidden. */
function lastReceivedRound(s: GameState, playerId: string): number {
  for (let i = s.rounds.length - 1; i >= 0; i--) {
    const r = s.rounds[i];
    if (r.judgeId === playerId) return i;
    if (r.chain.slice(1).includes(playerId)) return i;
  }
  return -1;
}

/** Offer: pass a card to an opponent and claim a creature — the
 *  true kind 55% of the time. Target selection, in order:
 *  1. Lethal push — an opponent showing 3 of a kind I hold is one
 *     card from losing, so push them there.
 *  2. Spread the heat — whoever has gone longest without receiving
 *     a card; among them, the most dangerous for the offered kind.
 *     Pure danger-max leaves a player with no face-up cards
 *     untargeted for a whole game (0 display = 0 danger = never
 *     picked once anyone shows 1) — the other half of the An↔Chi
 *     loop: Bình/Dũng stood and watched all 26 rounds.
 *  The opponent from the bot's last round is excluded throughout
 *  (the bot just played them). The exclusion only applies when
 *  another target exists, so a 2-player table is unaffected.
 *  Ties are broken uniformly at random — a sequential "replace with
 *  p=0.3" tie-break silently biased the pick toward the last player
 *  in the list, so bots almost never targeted the human host (first
 *  in the list) and the human never received a card in two full
 *  browser games. */
export function botOffer(s: GameState, bot: Player, rng: () => number = Math.random): BotOffer | null {
  if (bot.hand.length === 0) return null;
  const avoid = lastRoundPartner(s, bot);
  const others = s.players.filter(p => p.id !== bot.id);
  const targets = avoid && others.some(p => p.id !== avoid)
    ? others.filter(p => p.id !== avoid)
    : others;
  // 1. Lethal push.
  const lethal: { card: Card; target: Player }[] = [];
  for (const card of bot.hand) {
    for (const p of targets) {
      if (displayCount(s, p.id, card.kind) >= 3) lethal.push({ card, target: p });
    }
  }
  let pick: { card: Card; target: Player } | null = null;
  if (lethal.length) {
    pick = lethal[Math.floor(rng() * lethal.length)];
  } else {
    // 2. Stalest recipient first, then most dangerous for the kind.
    let stalest = Infinity;
    for (const p of targets) stalest = Math.min(stalest, lastReceivedRound(s, p.id));
    const candidates = targets.filter(p => lastReceivedRound(s, p.id) === stalest);
    let bestDanger = -1;
    const best: { card: Card; target: Player }[] = [];
    for (const card of bot.hand) {
      for (const p of candidates) {
        const danger = displayCount(s, p.id, card.kind);
        if (danger > bestDanger) { bestDanger = danger; best.length = 0; best.push({ card, target: p }); }
        else if (danger === bestDanger) best.push({ card, target: p });
      }
    }
    if (best.length) pick = best[Math.floor(rng() * best.length)];
  }
  if (!pick) return null;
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
