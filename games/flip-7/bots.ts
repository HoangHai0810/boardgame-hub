// Flip 7 bots. A bot knows exactly what a human in its seat could
// know: every line is face up, so it reads all Numbers/Modifiers/
// Second Chances on the table, the totals and the target. It never
// reads the deck order or the set-aside pile — the permutation test
// in tests/flip-7.bots.test.mjs proves its choice is unchanged when
// those are shuffled (it estimates remaining copies from the full
// 94-card composition minus the cards it can see).
//
// Hit/Stay model: one-step expected value. P(bust) comes from the
// unseen copies of the bot's own Numbers; a Second Chance makes the
// next duplicate survivable, so bust risk collapses to the value of
// losing the insurance. The expected gain of a safe flip includes
// Number value (doubled under x2), modifier/action value, and the
// Flip 7 bonus when one Number away. Race position bends the
// threshold: bank a total that reaches the target, chase harder when
// far behind the leader. Targeting: Freeze the biggest threat (or
// bank itself when its line is fat and nobody threatens), Flip Three
// the highest bust risk, pass a spare Second Chance to the seat
// furthest behind.
import {
  GameState, Player, ActionKind, copiesOf, lineScore, hasCard,
  eligibleTargets, buildDeck,
} from './logic';

export type BotAction =
  | { kind: 'hit' }
  | { kind: 'stay' }
  | { kind: 'target'; targetId: string };

/** Cards a human can see: every line on the table. */
function visibleCounts(s: GameState): Map<string, number> {
  const seen = new Map<string, number>();
  const add = (code: string) => seen.set(code, (seen.get(code) ?? 0) + 1);
  for (const p of s.players) {
    for (const v of p.numbers) add(`n${v}`);
    for (const m of p.modifiers) add(m === 'x2' ? 'mx2' : `m${m.slice(1)}`);
    if (p.secondChance) add('aSecondChance');
  }
  return seen;
}

export function botChoose(s: GameState, bot: Player, rng: () => number = Math.random): BotAction {
  if (s.pending && s.pending.chooserId === bot.id) {
    return { kind: 'target', targetId: botTarget(s, bot, s.pending.action, rng).id };
  }
  if (!hasCard(bot)) return { kind: 'hit' }; // Stay is illegal cardless

  const seen = visibleCounts(s);
  const deck = buildDeck();
  const unseen = new Map<string, number>();
  for (const code of deck) unseen.set(code, (unseen.get(code) ?? 0) + 1);
  for (const [code, n] of seen) unseen.set(code, Math.max(0, (unseen.get(code) ?? 0) - n));
  const unseenTotal = [...unseen.values()].reduce((a, b) => a + b, 0) || 1;

  const score = lineScore(bot.numbers, bot.modifiers);
  const hasX2 = bot.modifiers.includes('x2');

  // Bust probability on the next flip.
  let bustCards = 0;
  for (const v of bot.numbers) bustCards += unseen.get(`n${v}`) ?? 0;
  const pBustRaw = bustCards / unseenTotal;

  // Expected gain of the flip, before bust risk.
  let gain = 0;
  for (let v = 0; v <= 12; v++) {
    if (bot.numbers.includes(v)) continue;
    const p = (unseen.get(`n${v}`) ?? 0) / unseenTotal;
    gain += p * v * (hasX2 ? 2 : 1);
    if (bot.numbers.length === 6) gain += p * 15; // Flip 7 bonus
  }
  for (const [code, val] of [['m2', 2], ['m4', 4], ['m6', 6], ['m8', 8], ['m10', 10]] as const) {
    gain += ((unseen.get(code) ?? 0) / unseenTotal) * val;
  }
  // x2 doubles the Number sum; Freeze/Flip Three are weapons;
  // a Second Chance is insurance. Rough point values:
  gain += ((unseen.get('mx2') ?? 0) / unseenTotal) * bot.numbers.reduce((a, b) => a + b, 0);
  gain += ((unseen.get('aFreeze') ?? 0) / unseenTotal) * 4;
  gain += ((unseen.get('aFlipThree') ?? 0) / unseenTotal) * 3;
  if (!bot.secondChance) gain += ((unseen.get('aSecondChance') ?? 0) / unseenTotal) * 5;

  // With a Second Chance the duplicate only costs the insurance.
  const pBust = bot.secondChance ? 0 : pBustRaw;
  const insuranceCost = bot.secondChance ? pBustRaw * 5 : 0;
  const evHit = (1 - pBust) * (score + gain) - insuranceCost;

  // Race position: bank a winning total; chase when far behind.
  const leaderTotal = Math.max(...s.players.map(p => p.total));
  let appetite = 1.0; // hit when evHit >= score * appetite
  if (bot.total + score >= s.config.target && bot.total >= leaderTotal) appetite = 1.35;
  else if (leaderTotal - bot.total >= 60) appetite = 0.82;
  else if (leaderTotal - bot.total >= 35) appetite = 0.92;
  // One Number from Flip 7: the bonus + round-end denial is huge.
  if (bot.numbers.length === 6) appetite *= 0.72;
  // A fat line with no insurance is worth protecting.
  if (score >= 32 && !bot.secondChance) appetite *= 1.12;

  const jitter = 0.94 + rng() * 0.12;
  return evHit >= score * appetite * jitter ? { kind: 'hit' } : { kind: 'stay' };
}

function botTarget(s: GameState, bot: Player, action: ActionKind, rng: () => number): Player {
  const eligible = eligibleTargets(s);
  const others = eligible.filter(p => p.id !== bot.id);
  const threat = (p: Player) =>
    lineScore(p.numbers, p.modifiers)
    + (p.numbers.length === 6 ? 18 : 0) // about to Flip 7
    + Math.max(0, p.total + lineScore(p.numbers, p.modifiers) - s.config.target + 20) * 0.6;
  if (action === 'freeze') {
    const myScore = lineScore(bot.numbers, bot.modifiers);
    const bestOther = others.length ? Math.max(...others.map(threat)) : -1;
    // Bank a fat line when nobody else is the bigger story.
    if (myScore >= 26 && threat(bot) >= bestOther - 4 && rng() < 0.8) return bot;
    if (others.length === 0) return bot;
    return [...others].sort((a, b) => threat(b) - threat(a))[0];
  }
  if (action === 'flipThree') {
    if (others.length === 0) return bot;
    const bustRisk = (p: Player) =>
      p.numbers.reduce((sum, v) => sum + copiesOf(v), 0) * (p.secondChance ? 0.25 : 1)
      + threat(p) * 0.5;
    return [...others].sort((a, b) => bustRisk(b) - bustRisk(a))[0];
  }
  // Spare Second Chance: give it to the seat furthest behind.
  return [...eligible].sort((a, b) => a.total - b.total)[0];
}

/** Bots that owe a decision right now (the deciding bot, if any). */
export function botsOwingAction(s: GameState): Player[] {
  if (s.phase !== 'playing' || s.forced || s.dealQueue.length > 0) return [];
  const p = s.players.find(x => x.id === s.turnId);
  return p && p.isBot ? [p] : [];
}
