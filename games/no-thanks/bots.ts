// No Thanks! bots. A bot knows exactly what a human in its seat could
// know: its OWN chip count, the active card, the chip pile on it, the
// deck count, and everyone's face-up taken cards. It never reads
// another player's secret chips, the deck order, or the set-aside
// cards — the permutation test in tests/no-thanks.bots.test.mjs proves
// its choice is unchanged when those secrets are shuffled.
//
// Decision model: taking now costs (marginal card points − pile chips)
// in score. Passing costs 1 chip and risks the card being taken by
// someone it fits (public runs reveal that) or coming back dearer.
// The bot takes when the net cost drops under a threshold that rises
// when its chips run scarce, when a rival wants the card, and late in
// the round — and falls when the card is poison for the whole table
// (the pile will keep growing) or the bot is chip-rich.
import { GameState, Player, marginalCost } from './logic';

export type BotAction = 'pass' | 'take';

export function botChoose(s: GameState, bot: Player, rng: () => number = Math.random): BotAction {
  if (s.active === null) return 'take';
  if (bot.chips <= 0) return 'take'; // rulebook: no chips, no pass
  const card = s.active;
  const myMarginal = marginalCost(bot.cards, card);
  const netCost = myMarginal - s.pile;
  // A card that completes/extends my run for free (or better) with
  // chips on top is taken before anyone else grabs the bargain.
  if (netCost <= -2) return 'take';

  let threshold = 1;
  // Chip scarcity: every pass hurts more, and running dry forces a
  // take at the worst moment — grab a fair card while I still can.
  if (bot.chips <= 2) threshold += 6;
  else if (bot.chips <= 4) threshold += 3;
  else if (bot.chips >= 10) threshold -= 1;
  // Public threat: if a rival's run wants this card cheaply, passing
  // hands them a bargain — take it myself sooner if it fits me at all.
  const rivalMarginals = s.players
    .filter(p => p.id !== bot.id)
    .map(p => marginalCost(p.cards, card));
  const bestRival = Math.min(...rivalMarginals);
  if (bestRival <= 2 && myMarginal <= 10) threshold += 3;
  // Poison for everyone (including me): the pile will grow, wait.
  if (bestRival >= 12 && myMarginal >= 12) threshold -= 2;
  // Late round: fewer cards left to spend chips dodging, and leftover
  // chips are only worth 1 each — settle sooner.
  if (s.deck.length <= 3) threshold += 2;
  // A card that slots into my run is worth denying the table even at
  // a small net cost; a naked high card must arrive with real chips.
  if (myMarginal <= 0) threshold += 2;

  const jitter = (rng() - 0.5) * 3;
  return netCost <= threshold + jitter ? 'take' : 'pass';
}

/** Bots that owe a decision right now (the turn bot, if any). */
export function botsOwingAction(s: GameState): Player[] {
  if (s.phase !== 'playing') return [];
  const p = s.players.find(x => x.id === s.turnId);
  return p && p.isBot ? [p] : [];
}
