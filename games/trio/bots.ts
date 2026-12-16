// Trio bots — memory players. A bot knows exactly what a human in its
// seat could know: its own hand, the public table (hand counts, middle
// slots, trios won, cards revealed this turn) and a bounded memory of
// cards it has SEEN revealed earlier (known hand-ends and known middle
// positions). It never reads another player's hand or a face-down
// middle value — the permutation test in tests/trio.bots.test.mjs
// proves its choice is unchanged when secret cards are shuffled.
//
// Memory is fed by observe() from the PUBLIC state after every reveal,
// the same information every client receives. Entries are exact while
// remembered (cards only leave hands/middle by being collected as a
// trio, which observe() invalidates), but the memory is capped, so old
// sightings are forgotten like a human's.
import {
  GameState, Player, RevealSource, End, connectedFor, publicState,
} from './logic';

export interface BotMemory {
  /** `${playerId}:${end}` → value last seen at that hand end. */
  knownEnds: Map<string, { value: number; seq: number }>;
  /** Middle index → value last seen there. */
  knownMiddle: Map<number, { value: number; seq: number }>;
  /** `${playerId}:${end}` → value of the card BEHIND that end card,
   *  seen when the same end was revealed twice in one turn. Without
   *  this a bot re-guesses the card behind a known pair forever. */
  knownBehind: Map<string, { value: number; seq: number }>;
  lastSeq: number;
}

export const MEMORY_CAP = 26;

export function createBotMemory(): BotMemory {
  return { knownEnds: new Map(), knownMiddle: new Map(), knownBehind: new Map(), lastSeq: 0 };
}

type Pub = ReturnType<typeof publicState>;

/** Feed one public snapshot into a bot's memory. Call after every
 *  state change; revealSeq dedupes repeat broadcasts. */
export function observe(mem: BotMemory, pub: Pub): void {
  if (pub.revealSeq === mem.lastSeq) return;
  mem.lastSeq = pub.revealSeq;
  if (pub.stage === 'pause' && pub.pauseKind === 'mismatch') {
    // Cards return to where they came from: a revealed hand-end is that
    // end again, a middle card is back in its slot. If the same end was
    // revealed twice this turn, the FIRST card is the end once more
    // (the second sits behind it), so first sighting wins.
    const seen = new Set<string>();
    for (const r of pub.revealed) {
      if (r.source.kind === 'hand') {
        const key = `${r.source.playerId}:${r.source.end}`;
        if (!seen.has(key)) {
          seen.add(key);
          const prev = mem.knownEnds.get(key)?.value;
          if (prev !== undefined && prev !== r.value) mem.knownBehind.delete(key);
          mem.knownEnds.set(key, { value: r.value, seq: pub.revealSeq });
        } else {
          // Second card from the same end: it sits behind the first.
          mem.knownBehind.set(key, { value: r.value, seq: pub.revealSeq });
        }
      } else {
        mem.knownMiddle.set(r.source.index, { value: r.value, seq: pub.revealSeq });
      }
    }
  } else if (pub.stage === 'pause' && pub.pauseKind === 'trio' && pub.revealed.length === 3) {
    // Collected: those exact sources are gone, and every other memory
    // of that value is stale (all three copies just left the game).
    const v = pub.revealed[0].value;
    for (const [k, e] of mem.knownEnds) if (e.value === v) mem.knownEnds.delete(k);
    for (const [k, e] of mem.knownMiddle) if (e.value === v) mem.knownMiddle.delete(k);
    for (const [k, e] of mem.knownBehind) if (e.value === v) mem.knownBehind.delete(k);
    for (const r of pub.revealed) {
      if (r.source.kind === 'hand') mem.knownBehind.delete(`${r.source.playerId}:${r.source.end}`);
    }
  } else {
    // Mid-turn matching reveals: those cards are on the table, so the
    // next card at each touched end (and the emptied middle slot) is
    // unknown again — a remembered value there would be a phantom.
    for (const r of pub.revealed) {
      if (r.source.kind === 'hand') mem.knownEnds.delete(`${r.source.playerId}:${r.source.end}`);
      else mem.knownMiddle.delete(r.source.index);
    }
  }
  // Bounded memory: forget behind-cards first (they matter least),
  // then oldest middle sightings, then oldest ends. Current ends and
  // middle positions are the table itself — forgetting those makes a
  // bot re-guess the same sources forever.
  const total = () => mem.knownEnds.size + mem.knownMiddle.size + mem.knownBehind.size;
  while (total() > MEMORY_CAP) {
    const evictOldest = (map: Map<any, { value: number; seq: number }>): boolean => {
      let oldestKey: any = null; let oldestSeq = Infinity;
      for (const [k, e] of map) if (e.seq < oldestSeq) { oldestSeq = e.seq; oldestKey = k; }
      if (oldestKey === null) return false;
      map.delete(oldestKey);
      return true;
    };
    if (mem.knownBehind.size > 4 && evictOldest(mem.knownBehind)) continue;
    if (evictOldest(mem.knownMiddle)) continue;
    if (evictOldest(mem.knownBehind)) continue;
    if (!evictOldest(mem.knownEnds)) break;
  }
}

export function botsOwingAction(s: GameState): Player[] {
  if (s.phase !== 'playing' || s.stage !== 'reveal') return [];
  const p = s.players.find(x => x.id === s.turnId);
  return p?.isBot ? [p] : [];
}

interface Candidate { source: RevealSource; known: number | null }

/** Choose the bot's next reveal. Reads only public information + the
 *  bot's own hand + its memory (see header). */
export function botChooseReveal(
  s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random,
): RevealSource | null {
  if (s.phase !== 'playing' || s.stage !== 'reveal' || s.turnId !== bot.id) return null;
  const pub = publicState(s);

  const knownEnd = (playerId: string, end: End, handCount: number): number | null => {
    if (playerId === bot.id) {
      if (bot.hand.length === 0) return null;
      return end === 'low' ? bot.hand[0] : bot.hand[bot.hand.length - 1];
    }
    const touched = pub.revealed.filter(r => r.source.kind === 'hand' && r.source.playerId === playerId && r.source.end === end).length;
    if (touched === 1) {
      // The end card is on the table; the next card there is the one
      // remembered behind it (or unknown).
      return mem.knownBehind.get(`${playerId}:${end}`)?.value ?? null;
    }
    if (touched > 1) return null;
    const direct = mem.knownEnds.get(`${playerId}:${end}`)?.value;
    if (direct !== undefined) return direct;
    // A 1-card hand: low and high are the same card.
    if (handCount <= 1) {
      const other = mem.knownEnds.get(`${playerId}:${end === 'low' ? 'high' : 'low'}`)?.value;
      if (other !== undefined) return other;
    }
    return null;
  };

  const candidates: Candidate[] = [];
  for (const p of pub.players) {
    if (p.handCount === 0) continue;
    candidates.push({ source: { kind: 'hand', playerId: p.id, end: 'low' }, known: knownEnd(p.id, 'low', p.handCount) });
    if (p.handCount > 1) {
      candidates.push({ source: { kind: 'hand', playerId: p.id, end: 'high' }, known: knownEnd(p.id, 'high', p.handCount) });
    }
  }
  pub.middlePresent.forEach((present, index) => {
    if (present) candidates.push({ source: { kind: 'middle', index }, known: mem.knownMiddle.get(index)?.value ?? null });
  });
  if (!candidates.length) return null;

  const myTrios = pub.players.find(p => p.id === bot.id)?.trios ?? [];
  /** How much winning this value's trio is worth right now. */
  const winValue = (v: number): number => {
    // A bonus, not a trump: opening a lone known 7 must never beat
    // taking a known pair/trio (that loop stalls the whole table).
    if (v === 7) return 25;
    if (s.config.mode === 'simple') return myTrios.length >= 2 ? 20 : 10;
    return myTrios.some(t => connectedFor(t).includes(v)) ? 20 : 8;
  };
  const knownCopies = (v: number) => candidates.filter(c => c.known === v).length;
  /** Could an unknown candidate plausibly hold `v`? Sorted hands give
   *  bounds: a low end cannot exceed the known high, and vice versa. */
  const plausible = (c: Candidate, v: number): boolean => {
    if (c.known !== null) return c.known === v;
    if (c.source.kind !== 'hand') return true;
    const p = pub.players.find(x => x.id === (c.source as { playerId: string }).playerId);
    if (!p || p.id === bot.id) return true;
    const otherEnd: End = c.source.end === 'low' ? 'high' : 'low';
    const bound = knownEnd(p.id, otherEnd, p.handCount);
    if (bound === null) return true;
    return c.source.end === 'low' ? v <= bound : v >= bound;
  };

  const target = pub.revealed.length > 0 ? pub.revealed[0].value : null;
  let best: Candidate | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    let score = rng() * 1.5;
    if (target !== null) {
      // Hunting the matching card(s).
      if (c.known === target) score += 1000;
      else if (c.known !== null) score -= 1000; // known mismatch — never
      else if (!plausible(c, target)) score -= 500;
      else {
        // Guess: unknown middle and unknown ends are live chances;
        // an opponent's end also teaches us something either way.
        score += c.source.kind === 'middle' ? 12 : 10;
        if (c.source.kind === 'hand' && c.source.playerId !== bot.id) {
          score += 3;
          // A narrow bound from the known other end makes this end a
          // likelier home for the target than a wide-open guess.
          const p = pub.players.find(x => x.id === (c.source as { playerId: string }).playerId);
          const bound = p ? knownEnd(p.id, c.source.end === 'low' ? 'high' : 'low', p.handCount) : null;
          if (bound !== null) score += Math.max(0, 8 - Math.abs(bound - target));
        }
      }
    } else if (c.known !== null) {
      // Opening with a known card: worth it when another copy is
      // known-accessible, or the trio would win the game.
      const others = knownCopies(c.known) - 1;
      // The third copy may also hide BEHIND a known pair end (a
      // duplicate: reveal the same end twice), unless memory says
      // the card behind is something else.
      const duplicateReachable = candidates.filter(o => {
        if (o.known !== c.known || o.source.kind !== 'hand') return false;
        if (o.source.playerId === bot.id) {
          const h = bot.hand;
          return o.source.end === 'low' ? h[1] === c.known : h[h.length - 2] === c.known;
        }
        const behind = mem.knownBehind.get(`${o.source.playerId}:${o.source.end}`)?.value;
        return behind === undefined || behind === c.known;
      }).length;
      const plausibleThirds = candidates.filter(o => o !== c && o.known === null && plausible(o, c.known!)).length
        + duplicateReachable;
      if (others >= 1 && plausibleThirds === 0 && others < 2) {
        // Known pair, but the third copy is provably out of reach
        // (every other source is known not to hold it): opening the
        // pair again teaches nothing — explore instead.
        score += 4;
      } else {
        score += others * 40 + winValue(c.known);
        score += Math.min(plausibleThirds, 4) * 2;
      }
      if (c.source.kind === 'hand' && c.source.playerId === bot.id && others === 0) score -= 6; // don't gift info
    } else {
      // Exploring: an opponent's unknown end is the richest probe,
      // then an unknown middle card.
      score += c.source.kind === 'middle' ? 14 : 18;
      // Prefer probing sources that might pair with known cards:
      // each known value this source could plausibly hold adds weight.
      const pairable = new Set(candidates.filter(o => o.known !== null && plausible(c, o.known)).map(o => o.known));
      score += Math.min(pairable.size * 3, 12);
    }
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best?.source ?? null;
}
