// Bot brains for The Resistance — pure decisions, no timers or
// transport. The host engine
// (client/src/games/the-resistance/hostEngine.ts) calls these when a
// bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player couldn't.
//
// The bots are deliberately "a bit smart", not omniscient: a Resistance
// bot knows only its own role plus the public record (mission teams,
// revealed votes, fail counts); a Spy bot additionally knows its fellow
// spies, exactly like a human spy. Suspicion is scored from that public
// record, so a bot's reasoning stays honest — it can be fooled the same
// way a person can.
//
// Avalon mode keeps the same honesty rule per character: every bot
// decision reads only `knownEvilIds(bot)` (the night-script sight of
// its character) plus the public record — Merlin never uses Mordred's
// identity, Percival treats its pair as an unlabelled pair, Oberon
// coordinates with nobody. Merlin camouflages (it cannot reject every
// dirty team perfectly or the Assassin finds it), Morgana votes
// Good-like to fool Percival, and the Assassin shoots by public-record
// Merlin-likeness, so Oberon remains a possible miss.

import {
  GameState, Player, VoteChoice, MissionCard, teamSizeFor, failsNeeded,
  knownEvilIds, percivalPairIds, merlinLikelihood,
} from './logic';

/** Public-record suspicion per player id: higher = more likely a spy.
 *  A failed mission implicates its whole team (someone aboard failed
 *  it); a successful mission clears its team a little (a spy may have
 *  passed, so the clear is weaker than the implication). Approving a
 *  team that went on to fail, or leading one, adds a smaller mark. */
export function suspicionScores(s: GameState): Map<string, number> {
  const score = new Map<string, number>();
  const add = (id: string, v: number) => score.set(id, (score.get(id) ?? 0) + v);
  for (const p of s.players) score.set(p.id, 0);
  for (const m of s.missions) {
    if (!m || m.result === null) continue;
    if (m.result === 'fail') {
      // At least `fails` spies were aboard; spread the blame, sharper
      // when the team was small (fewer places to hide).
      const w = 2.4 / Math.max(1, m.team.length - (m.fails ?? 1) + 1);
      for (const id of m.team) add(id, w);
      add(m.leaderId, 0.4);
      for (const [id, v] of Object.entries(m.votes)) if (v === 'approve') add(id, 0.3);
    } else {
      for (const id of m.team) add(id, -0.8);
      for (const [id, v] of Object.entries(m.votes)) if (v === 'reject') add(id, 0.2);
    }
  }
  return score;
}

const winsOf = (s: GameState, r: 'success' | 'fail') => s.missions.filter(m => m?.result === r).length;

/** Evil ids this bot may legitimately treat as Evil: its night sight.
 *  In base mode that is the spy team; in Avalon it follows the night
 *  script (Merlin: Evil except Mordred; Oberon: only itself). */
const knownEvil = (s: GameState, bot: Player) => new Set(knownEvilIds(s, bot));

/** Percival's read on its pair: the member with the dirtier public
 *  record is probably Morgana. Only a clear gap counts as knowledge. */
function percivalSuspect(s: GameState, bot: Player): string | null {
  const pair = percivalPairIds(s, bot);
  if (pair.length !== 2) return null;
  const score = suspicionScores(s);
  const [a, b] = pair;
  const gap = (score.get(a) ?? 0) - (score.get(b) ?? 0);
  if (Math.abs(gap) < 0.8) return null;
  return gap > 0 ? a : b;
}

/** Players this bot treats as "do not put on my team / reject teams
 *  carrying them": known Evil, plus Percival's suspected Morgana. */
function distrusted(s: GameState, bot: Player): Set<string> {
  const set = knownEvil(s, bot);
  const suspect = percivalSuspect(s, bot);
  if (suspect) set.add(suspect);
  return set;
}

/** Order players by suspicion (least first), with a small rng jitter so
 *  equally-trusted players rotate instead of freezing into one team. */
function byTrust(s: GameState, bot: Player, rng: () => number): Player[] {
  const score = suspicionScores(s);
  return [...s.players].sort((a, b) => {
    const sa = (score.get(a.id) ?? 0) + rng() * 0.35;
    const sb = (score.get(b.id) ?? 0) + rng() * 0.35;
    return sa - sb;
  });
}

/** A bot leader's team. A Resistance leader builds from the most
 *  trusted players, itself first. A Spy leader slips exactly one spy
 *  aboard (itself, so it controls the fail) and fills the rest with
 *  trusted faces so the team passes the vote; late in a rejection
 *  streak it proposes a clean-looking team to win the vote it needs. */
export function botProposeTeam(s: GameState, bot: Player, rng: () => number = Math.random): string[] {
  const size = teamSizeFor(s.players.length, s.missionIndex);
  const trusted = byTrust(s, bot, rng).filter(p => p.id !== bot.id);
  if (bot.role === 'spy') {
    // Oberon knows no teammates, so its "clean" fill is just the
    // publicly trusted — it cannot slip a coordinated second Evil in.
    const evil = knownEvil(s, bot);
    const clean = trusted.filter(p => !evil.has(p.id));
    const team = [bot.id, ...clean.slice(0, size - 1).map(p => p.id)];
    // A spy occasionally proposes a genuinely clean team early to bank
    // trust — never when the Resistance is one mission from winning.
    if (s.missionIndex === 0 && winsOf(s, 'success') === 0 && rng() < 0.25) {
      return clean.slice(0, size).map(p => p.id);
    }
    return team;
  }
  // Good leader: itself plus the most trusted — never a player it
  // knows (or, as Percival, strongly suspects) is Evil while cleaner
  // seats exist. Merlin's proposals are how it leads without talking.
  const bad = distrusted(s, bot);
  const pool = trusted.filter(p => !bad.has(p.id));
  const fill = pool.length >= size - 1 ? pool : [...pool, ...trusted.filter(p => bad.has(p.id))];
  return [bot.id, ...fill.slice(0, size - 1).map(p => p.id)];
}

/** A bot's ballot. A Resistance bot approves teams it trusts and
 *  rejects teams carrying a likely spy — but at four rejections it
 *  always approves, because a fifth rejection hands the game to the
 *  spies on the spot. A Spy bot approves teams with a spy aboard and
 *  usually rejects clean ones, with enough camouflage approvals that
 *  its ballot alone doesn't give it away. */
export function botVote(s: GameState, bot: Player, rng: () => number = Math.random): VoteChoice {
  const team = s.proposedTeam ?? [];
  if (bot.role === 'spy') {
    const evil = knownEvil(s, bot);
    const spyAboard = team.some(id => evil.has(id));
    if (bot.character === 'oberon') {
      // Blind Evil: it only knows itself. On the team it approves (it
      // can fail the mission); off it, it leans approve hoping a
      // teammate it cannot name is aboard, tempered by suspicion.
      if (team.includes(bot.id)) return 'approve';
      if (s.rejectCount >= 4) return rng() < 0.7 ? 'reject' : 'approve';
      return rng() < 0.55 ? 'approve' : 'reject';
    }
    if (spyAboard) {
      // Morgana performs Merlin for Percival: she approves dirty teams
      // far less reliably than other Evil, especially when she is not
      // the Evil aboard.
      if (bot.character === 'morgana' && !team.includes(bot.id)) return rng() < 0.55 ? 'approve' : 'reject';
      return rng() < 0.92 ? 'approve' : 'reject';
    }
    // Clean team: mostly reject, but a fifth rejection wins the game
    // for the spies — push for it when the track is at four.
    if (s.rejectCount >= 4) return rng() < 0.75 ? 'reject' : 'approve';
    return rng() < 0.62 ? 'reject' : 'approve';
  }
  if (s.rejectCount >= 4) return 'approve';
  // Knowledge first: a team carrying Evil this bot knows (Merlin) or
  // strongly suspects (Percival's dirtier pair member) gets rejected —
  // with Merlin camouflage: on mission 1 it sometimes lets a single
  // low-profile Evil through, and it never rejects with perfect
  // reliability, or its ballot names it for the Assassin.
  const bad = distrusted(s, bot);
  const badAboard = team.filter(id => bad.has(id) && id !== bot.id);
  if (badAboard.length) {
    if (bot.character === 'merlin') {
      const score = suspicionScores(s);
      const lowProfile = badAboard.every(id => (score.get(id) ?? 0) < 0.6);
      if (s.missionIndex === 0 && badAboard.length === 1 && lowProfile && rng() < 0.45) return 'approve';
      if (s.rejectCount >= 3 && rng() < 0.35) return 'approve';
      return rng() < 0.8 ? 'reject' : 'approve';
    }
    return 'reject';
  }
  const score = suspicionScores(s);
  const others = team.filter(id => id !== bot.id);
  const worst = Math.max(0, ...others.map(id => score.get(id) ?? 0));
  const sum = others.reduce((a, id) => a + Math.max(0, score.get(id) ?? 0), 0);
  // A member blamed for two failed missions is a spy until proven
  // otherwise; a team of merely-unproven players gets the benefit of
  // the doubt, more so as the rejection track climbs.
  if (worst >= 2.2) return 'reject';
  const bar = 2.6 + s.rejectCount * 0.5;
  if (sum > bar) return 'reject';
  if (team.includes(bot.id)) return 'approve';
  return rng() < 0.85 ? 'approve' : 'reject';
}

/** A bot's mission card. Resistance must play Success (the engine
 *  enforces it). A Spy fails the mission when it counts: on mission 4
 *  at 7+ players a lone Fail changes nothing, so a solo spy passes and
 *  stays hidden, while two spies aboard both fail. With one Fail
 *  enough, only one spy aboard fails (the first by seat order) so a
 *  double Fail never narrows the hunt to two names. */
export function botMissionCard(s: GameState, bot: Player, rng: () => number = Math.random): MissionCard {
  if (bot.role !== 'spy') return 'success';
  const team = s.proposedTeam ?? [];
  // Coordination runs on KNOWN Evil only: Oberon cannot know another
  // Evil is aboard, and the others cannot know Oberon is — so an
  // Oberon pairing can double-Fail, exactly as at a real table.
  const evil = knownEvil(s, bot);
  const spiesAboard = team.filter(id => evil.has(id));
  const needed = failsNeeded(s.players.length, s.missionIndex);
  if (needed >= 2) return spiesAboard.length >= 2 ? 'fail' : 'success';
  if (spiesAboard.length >= 2) {
    const firstSpy = s.players.find(p => spiesAboard.includes(p.id));
    return firstSpy?.id === bot.id ? 'fail' : 'success';
  }
  // Sole spy aboard: fail unless building cover is worth more. Never
  // pass when the Resistance is one success from winning the game.
  if (winsOf(s, 'success') >= 2) return 'fail';
  if (winsOf(s, 'fail') >= 2) return rng() < 0.9 ? 'fail' : 'success';
  const p = s.missionIndex === 0 ? 0.68 : 0.8;
  return rng() < p ? 'fail' : 'success';
}

/** An Evil bot's assassination suggestion mark: its top Merlin
 *  candidate by public record, outside the Evil it knows. Oberon
 *  marks by public record alone (it knows no teammates to exclude
 *  beyond itself, so it can point at fellow Evil — blind, as dealt). */
export function botAssassinationMark(s: GameState, bot: Player, rng: () => number = Math.random): string | null {
  if (bot.role !== 'spy' || s.stage !== 'assassination') return null;
  const known = knownEvil(s, bot);
  const score = merlinLikelihood(s);
  // The Assassin is public in this stage (they step forward to shoot),
  // so excluding them is public knowledge, not a leak.
  const assassinId = s.players.find(p => p.character === 'assassin')?.id;
  const candidates = s.players.filter(p => p.id !== bot.id && !known.has(p.id) && p.id !== assassinId);
  if (!candidates.length) return null;
  let best: Player | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const v = (score.get(c.id) ?? 0) + rng() * 0.4;
    if (v > bestScore) { bestScore = v; best = c; }
  }
  return best?.id ?? null;
}

/** The Assassin bot's shot: highest Merlin-likeness outside known
 *  Evil, weighted by teammates' marks. Oberon is not known Evil to
 *  the Assassin, so the bot can shoot Oberon and miss — by design. */
export function botAssassinate(s: GameState, bot: Player, rng: () => number = Math.random): string | null {
  if (bot.character !== 'assassin' || s.stage !== 'assassination') return null;
  const known = knownEvil(s, bot);
  const score = merlinLikelihood(s);
  const candidates = s.players.filter(p => p.id !== bot.id && !known.has(p.id));
  if (!candidates.length) return null;
  let best: Player | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const markBoost = Object.values(s.assassination.marks).filter(t => t === c.id).length * 0.8;
    const v = (score.get(c.id) ?? 0) + markBoost + rng() * 0.9;
    if (v > bestScore) { bestScore = v; best = c; }
  }
  return best?.id ?? null;
}
