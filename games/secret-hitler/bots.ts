// Bot brains for Secret Hitler — pure decisions, no timers or
// transport. The host engine
// (client/src/games/secret-hitler/hostEngine.ts) calls these when a
// bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player couldn't.
//
// The bots are deliberately "a bit smart", not omniscient: a Liberal
// bot knows only its own role plus the public record (governments,
// revealed votes, enacted policies); a Fascist bot additionally knows
// its fellow Fascists and Hitler from the night script, its own
// investigation results, and the tiles it drew or was passed —
// exactly what a human in that seat would know. Suspicion is scored
// from that public record, so a bot's reasoning stays honest — it can
// be fooled the same way a person can. Hitler bots play Liberal
// (enact Liberal, vote Ja for Liberal governments) until the moment
// comes to be elected Chancellor.

import {
  GameState, Player, Policy, Power, VoteChoice,
  suspicionScores, eligibleChancellorIds, knownFascistIds,
  vetoAvailable, powerFor,
} from './logic';
import type { privateState } from './logic';

type Priv = ReturnType<typeof privateState>;

const alive = (s: GameState) => s.players.filter(p => p.alive);
const fascistSet = (s: GameState, bot: Player) => new Set(knownFascistIds(s, bot));
const hitlerOf = (s: GameState) => s.players.find(p => p.role === 'hitler');
const isFascistTeam = (bot: Player) => bot.role === 'fascist' || bot.role === 'hitler';

/** Trust = public suspicion, corrected by my own investigation
 *  notebook (a player I investigated as Fascist is never trusted; a
 *  player I investigated as Liberal is trusted). Lower = more
 *  trusted. */
function trustOf(s: GameState, bot: Player, priv: Priv): Map<string, number> {
  const score = suspicionScores(s);
  for (const [id, party] of Object.entries(priv.investigations)) {
    score.set(id, (score.get(id) ?? 0) + (party === 'fascist' ? 5 : -2));
  }
  return score;
}

/** Players ordered most-trusted first, with a small rng jitter so
 *  equally-trusted players rotate instead of freezing into one
 *  government. */
function byTrust(s: GameState, bot: Player, priv: Priv, rng: () => number): Player[] {
  const score = trustOf(s, bot, priv);
  return [...alive(s)].sort((a, b) => {
    const sa = (score.get(a.id) ?? 0) + rng() * 0.4;
    const sb = (score.get(b.id) ?? 0) + rng() * 0.4;
    return sa - sb;
  });
}

function mostTrustedId(s: GameState, bot: Player, priv: Priv, rng: () => number, exclude?: Set<string>): string | null {
  const order = byTrust(s, bot, priv, rng).filter(p => p.id !== bot.id && !(exclude && exclude.has(p.id)));
  return order[0]?.id ?? null;
}

function mostSuspectId(s: GameState, bot: Player, priv: Priv, rng: () => number, exclude?: Set<string>): string | null {
  const score = trustOf(s, bot, priv);
  let best: Player | null = null;
  let bestScore = -Infinity;
  for (const p of alive(s)) {
    if (p.id === bot.id || (exclude && exclude.has(p.id))) continue;
    const v = (score.get(p.id) ?? 0) + rng() * 0.4;
    if (v > bestScore) { bestScore = v; best = p; }
  }
  return best?.id ?? null;
}

/** A bot President's Chancellor nomination. Fascists nominate Hitler
 *  once 3 Fascist Policies are down (the win is on the table) — and
 *  only then, so the nomination itself does not give Hitler away
 *  early. Otherwise Fascists nominate a trusted-looking Liberal to
 *  bank trust; Liberals nominate the most trusted living eligible
 *  player. */
export function botNominate(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): string | null {
  const eligible = eligibleChancellorIds(s);
  if (!eligible.length) return null;
  if (isFascistTeam(bot) && s.fascistEnacted >= 3) {
    const hitler = hitlerOf(s);
    if (hitler && hitler.alive && eligible.includes(hitler.id) && bot.role !== 'hitler') return hitler.id;
  }
  if (isFascistTeam(bot)) {
    // Bank trust: nominate the most trusted Liberal-looking player
    // (never a fellow Fascist this early — a Fascist government that
    // enacts Fascist would burn two teammates at once).
    const fascists = fascistSet(s, bot);
    const liberals = byTrust(s, bot, priv, rng).filter(p => eligible.includes(p.id) && !fascists.has(p.id));
    if (liberals.length) return liberals[0].id;
  }
  const order = byTrust(s, bot, priv, rng).filter(p => eligible.includes(p.id));
  return order[0]?.id ?? eligible[0] ?? null;
}

/** A bot's ballot. Liberals vote Ja for governments they trust and
 *  Nein for governments carrying a suspected Fascist — but at two
 *  tracker failures they approve almost anything, because a third
 *  failure top-decks a policy from a Fascist-heavy deck. Fascists
 *  vote Nein to drive the tracker toward chaos, Ja when a teammate
 *  (or Hitler, once the win is live) is in the government, with
 *  enough camouflage Ja votes that a ballot alone does not give them
 *  away. */
export function botVote(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): VoteChoice {
  const presId = s.presidentId;
  const candId = s.candidateId;
  const score = trustOf(s, bot, priv);
  if (isFascistTeam(bot)) {
    const fascists = fascistSet(s, bot);
    const hitler = hitlerOf(s);
    // Hitler as Chancellor with 3+ Fascist down wins the game now.
    if (candId === hitler?.id && s.fascistEnacted >= 3) return 'ja';
    const teammateIn = (presId && fascists.has(presId)) || (candId && fascists.has(candId));
    if (teammateIn) return rng() < 0.92 ? 'ja' : 'nein';
    // Push chaos: reject Liberal governments, more so at tracker 2.
    if (s.tracker >= 2) return rng() < 0.78 ? 'nein' : 'ja';
    return rng() < 0.55 ? 'nein' : 'ja';
  }
  // Liberal (Hitler bots vote Liberal-like too: their cover is everything).
  if (s.tracker >= 2) return rng() < 0.9 ? 'ja' : 'nein';
  const presScore = presId ? (score.get(presId) ?? 0) : 0;
  const candScore = candId ? (score.get(candId) ?? 0) : 0;
  // At 3+ Fascist Policies the Chancellor vote IS the game (Hitler
  // wins it at once): an unproven candidate is not worth the risk —
  // only a player with a clearly Liberal record gets a Ja.
  if (s.fascistEnacted >= 3 && candScore > -0.5 && candId !== bot.id) return 'nein';
  // A candidate blamed for two failed governments is a Fascist until
  // proven otherwise; a merely-unproven pair gets the benefit of the
  // doubt, more so as the tracker climbs.
  if (candScore >= 2.2 || presScore >= 2.6) return 'nein';
  if (candScore + presScore > 3.4 + s.tracker * 0.5) return 'nein';
  if (candId === bot.id || presId === bot.id) return 'ja';
  return rng() < 0.85 ? 'ja' : 'nein';
}

/** A bot President's discard (3 tiles → pass 2). Liberals discard a
 *  Fascist tile when one is in the 3; Fascists discard a Liberal one;
 *  Hitler discards Fascist (plays Liberal). */
export function botPresidentDiscard(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): number {
  const hand = priv.presidentHand;
  if (!hand.length) return 0;
  const discardType: Policy = isFascistTeam(bot) && bot.role !== 'hitler' ? 'liberal' : 'fascist';
  const idx = hand.findIndex(t => t === discardType);
  return idx >= 0 ? idx : Math.floor(rng() * hand.length);
}

/** A bot Chancellor's discard (2 tiles → enact 1). Same team logic
 *  as the President. */
export function botChancellorDiscard(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): number {
  const hand = priv.chancellorHand;
  if (!hand.length) return 0;
  const enactType: Policy = isFascistTeam(bot) && bot.role !== 'hitler' ? 'fascist' : 'liberal';
  const idx = hand.findIndex(t => t !== enactType);
  return idx >= 0 ? idx : Math.floor(rng() * hand.length);
}

/** A bot Chancellor's veto ask: only a Liberal Chancellor asks, and
 *  only when both tiles are Fascist (vetoing a mixed pair would throw
 *  away a Liberal tile) — or, with a mixed pair and a fresh tracker,
 *  when the Chancellor does not trust the President to have passed
 *  honestly. Fascists never veto: a Fascist tile enacted is the goal. */
export function botRequestVeto(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): boolean {
  if (!vetoAvailable(s)) return false;
  // One ask per session: a refused veto cannot be re-asked.
  if (s.vetoRefused || s.vetoRequested) return false;
  if (isFascistTeam(bot)) return false;
  const hand = priv.chancellorHand;
  if (hand.length !== 2) return false;
  if (hand.every(t => t === 'fascist')) return true;
  if (hand.includes('fascist') && s.tracker < 2) {
    const score = trustOf(s, bot, priv);
    const presScore = s.presidentId ? (score.get(s.presidentId) ?? 0) : 0;
    return presScore >= 1.2 && rng() < 0.6;
  }
  return false;
}

/** A bot President's veto answer. The President knows the 2 tiles it
 *  passed, so this is an informed call, not a guess. Liberals agree
 *  only when both passed tiles are Fascist (a mixed pair still holds
 *  a Liberal tile the Chancellor can enact); Fascists refuse (force
 *  the enactment, hoping for Fascist); Hitler agrees on a double
 *  Fascist pair — it looks Liberal and costs the Fascists a tile
 *  they would rather not enact yet. */
export function botAnswerVeto(s: GameState, bot: Player, priv: Priv, rng: () => number = Math.random): boolean {
  const passed = priv.passedPolicies;
  if (passed.length !== 2) return false;
  if (passed.every(t => t === 'fascist')) return true;
  if (bot.role === 'liberal') return false;
  if (bot.role === 'hitler') return false;
  return false;
}

/** A bot's use of a Presidential power. Investigate: the most
 *  suspicious uninvestigated living player. Special Election: Liberals
 *  pick the most trusted living player; Fascists pick a fellow
 *  Fascist (preferring a non-Hitler teammate) so the next government
 *  stays in Fascist hands. Peek: no target. Execute: Liberals (and
 *  Hitler, playing Liberal) execute the most suspicious living
 *  player; Fascists execute the most trusted Liberal — removing a
 *  strong Liberal costs them nothing, since no party is revealed. */
export function botPowerTarget(s: GameState, bot: Player, priv: Priv, power: Power, rng: () => number = Math.random): string | null {
  if (power === 'peek') return null;
  if (power === 'investigate') {
    const cands = alive(s).filter(p => p.id !== bot.id && !s.investigated.includes(p.id)).map(p => p.id);
    // Never target an already-investigated player (the rulebook
    // forbids it, and the engine refuses it).
    return mostSuspectId(s, bot, priv, rng, new Set(s.investigated)) ?? cands[0] ?? null;
  }
  if (power === 'special') {
    if (isFascistTeam(bot)) {
      const fascists = fascistSet(s, bot);
      const mates = alive(s).filter(p => p.id !== bot.id && fascists.has(p.id) && p.role !== 'hitler');
      if (mates.length) return byTrust(s, bot, priv, rng).find(p => mates.some(m => m.id === p.id))?.id ?? mates[0].id;
      const hitler = hitlerOf(s);
      if (hitler && hitler.alive && hitler.id !== bot.id) return hitler.id;
    }
    return mostTrustedId(s, bot, priv, rng);
  }
  if (power === 'execute') {
    if (isFascistTeam(bot) && bot.role === 'fascist') {
      // Remove the most trusted Liberal: the table loses a strong
      // Liberal voice and learns nothing from the kill.
      const fascists = fascistSet(s, bot);
      return mostTrustedId(s, bot, priv, rng, fascists)
        ?? mostSuspectId(s, bot, priv, rng, fascists)
        ?? alive(s).find(p => p.id !== bot.id)?.id ?? null;
    }
    return mostSuspectId(s, bot, priv, rng)
      ?? alive(s).find(p => p.id !== bot.id)?.id ?? null;
  }
  return null;
}

/** Sanity helper for the bots test: the power the Nth Fascist
 *  enactment grants (re-exported so the test does not re-derive the
 *  board). */
export { powerFor };
