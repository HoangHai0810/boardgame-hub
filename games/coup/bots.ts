// Bot brains for Coup — pure decisions, no timers or transport. The
// host engine (client/src/games/coup/hostEngine.ts) calls these when a
// bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only the
// public record — the feed-derived claim ledger, revealed cards, coins,
// hand COUNTS and the open pending — plus its own hand. It never reads
// another player's card kinds, the Court deck order, `stats` (the bluff
// count logic.ts hides until results) or `_pendingBluff`.
//
// Two facts of the shipped logic shape the ledger:
//  - The state feed keeps the last 128 entries (the public view ships
//    only 8), so the ledger updates incrementally on every broadcast
//    (new entries diffed by reference) and a fresh memory after a host
//    migration rebuilds the whole round's ledger from the feed.
//  - A proven claim swaps the shown card back into the Court and draws
//    a replacement (`replaceShownCard`). "Just proved Duke" therefore
//    means that Duke is GONE — an immediate Duke re-claim from the same
//    player is suspicious, not credible (`provenThenSwapped`).

import {
  GameState, Player, CharKind, ActionKind, FeedEntry,
  CHARS, CHAR_COUNT, BLOCK_CHARS, legalActions, canBlock, isChallengeable,
} from './logic';

/* ---------------- claim ledger ---------------- */

export interface PlayerMemory {
  /** Claims per character since the player's last Exchange (actions + blocks). */
  claims: Record<CharKind, number>;
  /** Claims proven true (the card was shown — and swapped away). */
  proven: Record<CharKind, number>;
  /** Times caught bluffing, total and per character. */
  caught: number;
  caughtChar: Record<CharKind, number>;
  /** Action-sequence number when the player last proved (and swapped
   *  away) each character; cleared by an Exchange. */
  provenThenSwapped: Partial<Record<CharKind, number>>;
  /** Action-sequence number of the player's last claim per character. */
  lastClaimSeq: Partial<Record<CharKind, number>>;
  lastExchangeSeq: number;
}

export interface BotMemory {
  round: number;
  /** Counts declared actions observed this round (recency clock). */
  seq: number;
  claimsTotal: number;
  challenges: number;
  players: Record<string, PlayerMemory>;
  /** Feed entries already folded into the ledger (by reference). */
  lastFeed: FeedEntry[];
}

const zeroChars = (): Record<CharKind, number> => ({ duke: 0, assassin: 0, captain: 0, ambassador: 0, contessa: 0 });

export function createBotMemory(): BotMemory {
  return { round: -1, seq: 0, claimsTotal: 0, challenges: 0, players: {}, lastFeed: [] };
}

function rec(mem: BotMemory, id: string): PlayerMemory {
  let r = mem.players[id];
  if (!r) {
    r = {
      claims: zeroChars(), proven: zeroChars(), caught: 0, caughtChar: zeroChars(),
      provenThenSwapped: {}, lastClaimSeq: {}, lastExchangeSeq: -1,
    };
    mem.players[id] = r;
  }
  return r;
}

function applyFeed(mem: BotMemory, e: FeedEntry): void {
  switch (e.kind) {
    case 'action': {
      mem.seq += 1;
      if (e.by && e.char) {
        const r = rec(mem, e.by);
        r.claims[e.char] += 1;
        r.lastClaimSeq[e.char] = mem.seq;
        mem.claimsTotal += 1;
      }
      break;
    }
    case 'block': {
      if (e.by && e.char) {
        const r = rec(mem, e.by);
        r.claims[e.char] += 1;
        r.lastClaimSeq[e.char] = mem.seq;
        mem.claimsTotal += 1;
      }
      break;
    }
    case 'challenge-win':
    case 'block-challenge-win': {
      // The claimant/blocker proved the character — and the shown card
      // was swapped into the Court for a random replacement.
      mem.challenges += 1;
      if (e.targetId && e.char) {
        const r = rec(mem, e.targetId);
        r.proven[e.char] += 1;
        r.provenThenSwapped[e.char] = mem.seq;
      }
      break;
    }
    case 'challenge-fail':
    case 'block-challenge-fail': {
      mem.challenges += 1;
      if (e.targetId && e.char) {
        const r = rec(mem, e.targetId);
        r.caught += 1;
        r.caughtChar[e.char] += 1;
      }
      break;
    }
    case 'exchange': {
      // A redrawn hand voids every "holds X" inference for that player;
      // the bluff tendency (caught count) persists.
      if (e.by) {
        const r = rec(mem, e.by);
        r.claims = zeroChars();
        r.proven = zeroChars();
        r.provenThenSwapped = {};
        r.lastExchangeSeq = mem.seq;
      }
      break;
    }
    default:
      break;
  }
}

/** Fold every feed entry the ledger has not seen yet into the memory.
 *  Called by the host on every broadcast (and by tests after every
 *  logic step). A round change resets the ledger; a restored state
 *  (host migration) rebuilds from the state feed, whose 128-entry
 *  retention covers a full round in practice. */
export function updateBotMemory(mem: BotMemory, s: GameState): void {
  if (mem.round !== s.round) {
    mem.round = s.round;
    mem.seq = 0;
    mem.claimsTotal = 0;
    mem.challenges = 0;
    mem.players = {};
    mem.lastFeed = [];
  }
  const seen = new Set(mem.lastFeed);
  const fresh = s.feed.filter(e => !seen.has(e));
  // Feed is newest-first; apply oldest-first so sequence numbers and
  // exchange resets land in the order events happened.
  for (let i = fresh.length - 1; i >= 0; i--) applyFeed(mem, fresh[i]);
  mem.lastFeed = [...s.feed];
}

/* ---------------- public-record helpers ---------------- */

const holds = (bot: Player, char: CharKind) => bot.hand.some(c => c.kind === char);
const influence = (p: Player) => p.hand.length; // hand COUNT is public
const aliveOpponents = (s: GameState, bot: Player) => s.players.filter(p => !p.eliminated && p.id !== bot.id);
const revealedCount = (s: GameState, char: CharKind) =>
  s.players.reduce((n, p) => n + p.revealed.filter(c => c.kind === char).length, 0);
const revealedTotal = (s: GameState) => s.players.reduce((n, p) => n + p.revealed.length, 0);

/** Copies of `char` that could still sit in another player's hand or
 *  the Court, from this bot's seat: total − revealed − my own hand.
 *  At 0, any claim of that character is certainly a bluff. */
export function copiesLeft(s: GameState, bot: Player, char: CharKind): number {
  return CHAR_COUNT[char] - revealedCount(s, char) - bot.hand.filter(c => c.kind === char).length;
}

/** How suspicious a claim of `char` by `claimantId` looks from this
 *  bot's seat. `excludeCurrent` evaluates the open pending claim, which
 *  the ledger has already counted (the host updates before driving
 *  bots), so prior claims are `claims − 1` for that evaluation. */
export function suspicionScore(
  mem: BotMemory, s: GameState, bot: Player, claimantId: string, char: CharKind,
  excludeCurrent = false,
): number {
  const left = copiesLeft(s, bot, char);
  if (left <= 0) return Infinity;
  const r = mem.players[claimantId];
  const claims = r?.claims[char] ?? 0;
  const priorClaims = excludeCurrent ? Math.max(0, claims - 1) : claims;
  let score = 0.9; // base bluff prior: a first claim at copiesLeft 2 sits well under every threshold
  score += priorClaims * 0.55;
  score += (r?.caughtChar[char] ?? 0) * 1.1 + Math.max(0, (r?.caught ?? 0) - (r?.caughtChar[char] ?? 0)) * 0.4;
  const swappedSeq = r?.provenThenSwapped[char];
  if (swappedSeq != null) {
    const age = mem.seq - swappedSeq;
    score += age <= 2 ? 2.2 : age <= 5 ? 1.3 : 0.6;
  }
  // Distinct-claimant pressure: more different claimants than copies
  // that could exist means most of them are lying.
  const claimants = new Set<string>();
  for (const p of s.players) {
    if (p.eliminated) continue;
    if ((mem.players[p.id]?.claims[char] ?? 0) > 0) claimants.add(p.id);
  }
  if (excludeCurrent) claimants.add(claimantId);
  score += Math.max(0, claimants.size - left) * 0.9;
  score += (2 - left) * 0.5;
  return score;
}

/** A claim this bot currently believes (claimed before, low suspicion). */
function credibleClaim(mem: BotMemory, s: GameState, bot: Player, playerId: string, char: CharKind): boolean {
  if ((mem.players[playerId]?.claims[char] ?? 0) <= 0) return false;
  return suspicionScore(mem, s, bot, playerId, char) < 1.6;
}

/** How suspicious this bot's own claim of `char` looks to the table
 *  (public record only — the bot estimates its own image honestly). */
function ownClaimRisk(mem: BotMemory, bot: Player, char: CharKind): number {
  const r = mem.players[bot.id];
  if (!r) return 0;
  let risk = r.claims[char] * 0.45 + r.caught * 0.6 + r.caughtChar[char] * 0.5;
  if (r.provenThenSwapped[char] != null) risk += 1.6;
  return Math.min(3, risk);
}

const tableChallengeRate = (mem: BotMemory) =>
  mem.claimsTotal > 0 ? Math.min(0.8, mem.challenges / mem.claimsTotal) : 0.25;

export function threatScore(p: Player): number {
  return p.coins + 3 * influence(p) + (p.coins >= 7 ? 4 : 0);
}

const noisyThreshold = (base: number, rng: () => number) => base * (0.85 + rng() * 0.3);

/* ---------------- card values (lose / exchange) ---------------- */

const BASE_VALUE: Record<CharKind, number> = {
  duke: 5, assassin: 4.4, captain: 3.4, contessa: 3.0, ambassador: 2.4,
};

/** What one influence card is worth to this bot right now. */
export function cardValue(s: GameState, bot: Player, mem: BotMemory, kind: CharKind): number {
  let v = BASE_VALUE[kind];
  const opps = aliveOpponents(s, bot);
  const aliveCount = opps.length + 1;
  const oppMaxCoins = Math.max(0, ...opps.map(p => p.coins));
  const early = revealedTotal(s) <= 4;
  switch (kind) {
    case 'duke':
      if (early) v += 0.6;
      if (aliveCount <= 2 && bot.coins >= 7) v -= 0.8; // endgame wants kills, not economy
      break;
    case 'assassin':
      v += bot.coins >= 3 ? 1.3 : bot.coins >= 2 ? 0.4 : -0.3;
      if (aliveCount <= 3) v += 0.7;
      if (oppMaxCoins >= 7) v += 0.5;
      break;
    case 'captain':
      if (opps.some(p => p.coins >= 4)) v += 0.5;
      break;
    case 'contessa': {
      const recentAssassin = opps.some(p => {
        const seq = mem.players[p.id]?.lastClaimSeq.assassin;
        return seq != null && mem.seq - seq <= 2;
      });
      const anyAssassin = opps.some(p => (mem.players[p.id]?.claims.assassin ?? 0) > 0);
      if (recentAssassin) v += 2.8;
      else if (anyAssassin) v += 0.8;
      if (aliveCount <= 2) {
        // 1v1 coin math: Contessa stops an Assassinate, never a Coup.
        if (oppMaxCoins >= 7) v -= 0.6;
        else if (oppMaxCoins >= 3) v += 1.2;
        else v += 0.3;
      }
      break;
    }
    case 'ambassador':
      v += revealedTotal(s) <= 3 ? 0.5 : -0.2;
      break;
  }
  return v;
}

/* ---------------- 1. declare ---------------- */

export interface BotDeclare { kind: ActionKind; targetId?: string }

export function botDeclare(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): BotDeclare {
  const legal = legalActions(s, bot);
  const opps = aliveOpponents(s, bot);
  const inf = influence(bot);
  const challengeRate = tableChallengeRate(mem);
  const candidates: { kind: ActionKind; targetId?: string; score: number }[] = [];
  const push = (kind: ActionKind, score: number, targetId?: string) => {
    if (legal.includes(kind)) candidates.push({ kind, targetId, score: score + rng() * 0.55 });
  };

  push('income', 2.4 + (bot.coins === 6 ? 0.7 : 0) + (bot.coins >= 7 ? -1.2 : 0) + (inf === 1 ? 0.4 : 0));

  if (legal.includes('foreign-aid')) {
    const dukeRisk = opps.some(p => credibleClaim(mem, s, bot, p.id, 'duke'))
      ? 2.4
      : copiesLeft(s, bot, 'duke') >= 2 ? 0.8 : 0.3;
    push('foreign-aid', 4.3 - dukeRisk - (bot.coins >= 7 ? 1.0 : 0));
  }

  if (legal.includes('coup') && opps.length) {
    let best: Player | null = null;
    let bestValue = -Infinity;
    for (const p of opps) {
      // Jitter breaks target ties randomly — without it, first-max
      // seat order gangs every bot onto the earliest seat (the solo
      // human host sits there).
      const value = threatScore(p) + (influence(p) === 1 ? 2.5 : 0) + (p.coins >= 7 ? 1.5 : 0) + rng() * 1.0;
      if (value > bestValue) { bestValue = value; best = p; }
    }
    push('coup', 9.0 + bestValue * 0.5 + (bot.coins >= 10 ? 50 : 0) + (bot.coins >= 9 ? 1.2 : 0), best!.id);
  }

  if (legal.includes('tax')) {
    if (holds(bot, 'duke')) {
      push('tax', 6.4 - (bot.coins >= 7 ? 1.0 : 0));
    } else if (copiesLeft(s, bot, 'duke') >= 2) {
      push('tax', 4.9 - ownClaimRisk(mem, bot, 'duke') * 0.7 - challengeRate * 1.6 - (inf === 1 ? 1.2 : 0));
    } else if (copiesLeft(s, bot, 'duke') === 1) {
      push('tax', 2.2 - ownClaimRisk(mem, bot, 'duke'));
    }
  }

  if (legal.includes('assassinate') && opps.length) {
    const trueClaim = holds(bot, 'assassin');
    if (trueClaim || copiesLeft(s, bot, 'assassin') >= 2) {
      let best: Player | null = null;
      let bestValue = -Infinity;
      for (const p of opps) {
        const blockRisk = credibleClaim(mem, s, bot, p.id, 'contessa')
          ? 2.6
          : 0.7 + (copiesLeft(s, bot, 'contessa') >= 2 ? 0.4 : 0) + (influence(p) === 1 ? 0.3 : 0);
        const value = (influence(p) === 1 ? 3.4 : 0) + threatScore(p) * 0.5 - blockRisk + rng() * 1.0;
        if (value > bestValue) { bestValue = value; best = p; }
      }
      const challengeRisk = trueClaim ? 0.35 : 1.15 + ownClaimRisk(mem, bot, 'assassin') * 0.6;
      let score = 6.0 + bestValue - challengeRisk;
      // A true Assassin finishes a 1-influence target cheaper than a
      // Coup while the bot is below 9 coins.
      if (best && influence(best) === 1 && trueClaim && bot.coins < 9) score += 1.8;
      if (opps.length === 1 && opps[0].coins >= 7 && bot.coins < 7) score += 1.8;
      push('assassinate', score, best!.id);
    }
  }

  if (legal.includes('steal')) {
    const targets = opps.filter(p => p.coins >= 1);
    if (targets.length) {
      const trueClaim = holds(bot, 'captain');
      const left = copiesLeft(s, bot, 'captain');
      if (trueClaim || left >= 1) {
        let best: Player | null = null;
        let bestValue = -Infinity;
        for (const p of targets) {
          const blockRisk = credibleClaim(mem, s, bot, p.id, 'captain') || credibleClaim(mem, s, bot, p.id, 'ambassador')
            ? 2.1 : 0.65;
          const value = Math.min(2, p.coins) * 0.95 + threatScore(p) * 0.28 - blockRisk + rng() * 1.0;
          if (value > bestValue) { bestValue = value; best = p; }
        }
        const challengeRisk = trueClaim ? 0.35 : left >= 2 ? 1.05 + ownClaimRisk(mem, bot, 'captain') * 0.6 : 2.2;
        let score = 1.6 + bestValue - challengeRisk;
        if (opps.length === 1 && opps[0].coins >= 7 && bot.coins < 7) score += 1.6;
        push('steal', score, best!.id);
      }
    }
  }

  if (legal.includes('exchange')) {
    const trueClaim = holds(bot, 'ambassador');
    const left = copiesLeft(s, bot, 'ambassador');
    if (trueClaim || left >= 1) {
      const values = bot.hand.map(c => cardValue(s, bot, mem, c.kind));
      const minValue = Math.min(...values);
      const duplicate = bot.hand.length === 2 && bot.hand[0].kind === bot.hand[1].kind;
      const weakness = (5.2 - minValue) + (duplicate ? 1.3 : 0) + (values.reduce((a, b) => a + b, 0) < 6 ? 0.8 : 0);
      const challengeRisk = trueClaim ? 0.35 : left >= 2 ? 1.0 + ownClaimRisk(mem, bot, 'ambassador') * 0.5 : 1.9;
      let score = 1.7 + weakness * 0.65 + (revealedTotal(s) <= 3 ? 0.7 : 0) - challengeRisk;
      if (trueClaim && weakness > 2) score += 1.0;
      push('exchange', score);
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0] ?? { kind: 'income' as ActionKind };
  return { kind: top.kind, targetId: top.targetId };
}

/* ---------------- 2. respond (challenge?) ---------------- */

export function botRespond(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): 'pass' | 'challenge' {
  const pending = s.pending;
  if (!pending || pending.stage !== 'respond') return 'pass';
  const action = pending.action;
  if (!isChallengeable(action) || !action.char) return 'pass';
  if (copiesLeft(s, bot, action.char) <= 0) return 'challenge';

  const susp = suspicionScore(mem, s, bot, action.actorId, action.char, true);
  const inf = influence(bot);
  const targeted = action.targetId === bot.id;
  let threshold = inf >= 2 ? 2.3 : 3.6;

  if (action.kind === 'assassinate' && targeted) {
    if (holds(bot, 'contessa')) {
      // A safe block exists: challenge only on extreme suspicion (and
      // never at 1 influence, where a wrong challenge is death while
      // the block saves the bot for free).
      if (inf === 1) return 'pass';
      threshold = 4.2;
    } else if (inf === 1) {
      // Die either way if passive: bluff-block Contessa is the main
      // survival path; challenge only when the Assassin claim itself
      // looks likely false.
      threshold = 3.4;
    } else {
      // A wrong challenge here is double danger (challenge loss +
      // assassination = death), so demand real suspicion.
      threshold = 3.0;
    }
  } else if (action.kind === 'steal' && targeted) {
    threshold -= 0.4;
    if (holds(bot, 'captain') || holds(bot, 'ambassador')) threshold += 1.2;
  } else if (action.kind === 'exchange') {
    threshold += 0.4; // stopping a card swap is rarely worth an influence
  } else if (action.kind === 'assassinate' && !targeted) {
    // Challenging someone else's assassination shields the target at
    // the challenger's risk (a wrong challenge is double danger for
    // the challenger, then the target may still block) — demand more
    // suspicion than when the bot itself is targeted.
    threshold += 0.6;
  } else if (action.kind === 'steal' && !targeted) {
    threshold += 0.3;
  }
  if (aliveOpponents(s, bot).length === 1) threshold -= 0.4; // 1v1: nobody else shoulders the risk

  return susp >= noisyThreshold(threshold, rng) ? 'challenge' : 'pass';
}

/* ---------------- 3. block ---------------- */

export function botBlock(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): CharKind | null {
  const pending = s.pending;
  if (!pending || (pending.stage !== 'respond' && pending.stage !== 'blockWindow')) return null;
  const action = pending.action;
  if (!canBlock(s, bot, action)) return null;
  const blockChars = BLOCK_CHARS[action.kind] ?? [];
  const inf = influence(bot);

  if (action.kind === 'foreign-aid') {
    if (holds(bot, 'duke')) return rng() < 0.92 ? 'duke' : null;
    const actor = s.players.find(p => p.id === action.actorId);
    if (inf >= 2 && actor && actor.coins >= 5 && copiesLeft(s, bot, 'duke') >= 2 && rng() < 0.22) return 'duke';
    return null;
  }

  if (action.kind === 'assassinate') {
    if (holds(bot, 'contessa')) return 'contessa';
    if (copiesLeft(s, bot, 'contessa') <= 0) return null;
    if (inf === 1) return rng() < 0.85 ? 'contessa' : null; // the only survival path
    return copiesLeft(s, bot, 'contessa') >= 2 && rng() < 0.12 ? 'contessa' : null;
  }

  if (action.kind === 'steal') {
    if (holds(bot, 'captain')) return 'captain';
    if (holds(bot, 'ambassador')) return 'ambassador';
    if (copiesLeft(s, bot, 'captain') >= 2) {
      const p = inf === 1 ? 0.08 : bot.coins >= 6 ? 0.35 : 0.18;
      if (rng() < p) return 'captain';
    }
    if (copiesLeft(s, bot, 'captain') < 2 && copiesLeft(s, bot, 'ambassador') >= 2 && inf >= 2 && rng() < 0.15) {
      return 'ambassador';
    }
    return null;
  }

  return blockChars.find(c => holds(bot, c)) ?? null;
}

/* ---------------- 4. challenge a block ---------------- */

export function botChallengeBlock(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): 'pass' | 'challenge' {
  const pending = s.pending;
  if (!pending || pending.stage !== 'blockRespond') return 'pass';
  if (copiesLeft(s, bot, pending.blockChar) <= 0) return 'challenge';
  const susp = suspicionScore(mem, s, bot, pending.blockerId, pending.blockChar, true);
  const inf = influence(bot);
  let threshold = inf >= 2 ? 2.4 : 3.7;
  if (pending.action.actorId === bot.id) {
    threshold -= 0.6; // my own action was blocked
    if (pending.action.kind === 'assassinate' && inf === 1) threshold = 3.4; // wrong = death
  }
  if (aliveOpponents(s, bot).length === 1) threshold -= 0.3;
  return susp >= noisyThreshold(threshold, rng) ? 'challenge' : 'pass';
}

/* ---------------- 5. choose influence to lose ---------------- */

export function botChooseLose(s: GameState, bot: Player, mem: BotMemory): string {
  let worst = bot.hand[0];
  let worstValue = Infinity;
  for (const card of bot.hand) {
    const v = cardValue(s, bot, mem, card.kind);
    if (v < worstValue) { worstValue = v; worst = card; }
  }
  return worst.id;
}

/* ---------------- 6. choose exchange keep ---------------- */

const SYNERGY: Partial<Record<string, number>> = {
  'assassin+duke': 1.6,
  'contessa+duke': 1.1,
  'assassin+contessa': 1.3,
  'captain+duke': 0.8,
  'captain+contessa': 0.5,
  'assassin+captain': 0.6,
};

function comboScore(s: GameState, bot: Player, mem: BotMemory, kinds: CharKind[]): number {
  let score = kinds.reduce((n, k) => n + cardValue(s, bot, mem, k), 0);
  if (kinds.length === 2) {
    if (kinds[0] === kinds[1]) {
      score -= kinds[0] === 'duke' && revealedTotal(s) <= 3 ? 0.7 : 1.6;
    } else {
      const key = [...kinds].sort().join('+');
      score += SYNERGY[key] ?? 0;
    }
  }
  return score;
}

export function botChooseExchange(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): string[] {
  const pending = s.pending;
  const keepCount = pending?.stage === 'exchange' ? pending.keepCount : Math.min(2, bot.hand.length);
  const hand = bot.hand;
  let best: string[] = hand.slice(0, keepCount).map(c => c.id);
  let bestScore = -Infinity;
  const idx = hand.map((_, i) => i);
  const combos: number[][] = [];
  const walk = (start: number, chosen: number[]) => {
    if (chosen.length === keepCount) { combos.push([...chosen]); return; }
    for (let i = start; i < idx.length; i++) { chosen.push(idx[i]); walk(i + 1, chosen); chosen.pop(); }
  };
  walk(0, []);
  for (const combo of combos) {
    const kinds = combo.map(i => hand[i].kind);
    const score = comboScore(s, bot, mem, kinds) + rng() * 0.15;
    if (score > bestScore) { bestScore = score; best = combo.map(i => hand[i].id); }
  }
  return best;
}

// Re-exported for tests / host convenience.
export { CHARS };
