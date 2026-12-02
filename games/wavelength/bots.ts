// Bot brains for Wavelength — pure decisions, no timers or transport.
// The host engine (client/src/games/wavelength/hostEngine.ts) calls
// these when a bot owes an action, then runs the result through the
// same validated logic functions a human's tap goes through.
//
// Bots reason from the scored clue bank (SPECTRA[].clues): a bot
// Psychic picks the bank clue nearest the hidden target; a bot
// guesser reads the clue's bank position (or matches a free-typed
// clue against the bank by word overlap) and adds human-like noise.
// A guessing bot NEVER sees the target — it works from the clue only,
// exactly like a person. Honest limit: free-typed clues that share no
// words with the bank leave bots guessing near the middle.

import { GameState, Player, Side, SPECTRA, nearestBankClue } from './logic';

/** Roughly-normal noise in [-1, 1] (mean of 3 uniforms). */
function noise(rng: () => number): number {
  return (rng() + rng() + rng()) / 3 * 2 - 1;
}

const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v * 10) / 10));

/** Bot Psychic: the bank clue nearest the target, with a small
 *  chance of taking the second-nearest so bot clues are not robotic. */
export function botClueBankIdx(s: GameState, rng: () => number = Math.random): number {
  const spec = SPECTRA[s.spectrumIdx];
  const ranked = spec.clues
    .map((c, i) => ({ i, d: Math.abs(c[2] - s.target) }))
    .sort((a, b) => a.d - b.d);
  if (ranked.length > 1 && rng() < 0.2) return ranked[1].i;
  return ranked[0]?.i ?? nearestBankClue(s);
}

/** A guesser's reading of the current clue: its bank position when
 *  the clue came from the bank (or matches one), else a word-overlap
 *  match against the bank, else the middle of the spectrum. */
export function clueEstimate(s: GameState): number {
  const spec = SPECTRA[s.spectrumIdx];
  if (s.clueBankIdx !== null && spec.clues[s.clueBankIdx]) return spec.clues[s.clueBankIdx][2];
  const text = s.clueText.toLowerCase().trim();
  if (!text) return 50;
  const words = new Set(text.split(/\s+/).filter(Boolean));
  let best: number | null = null; let bestScore = 0;
  for (const [vi, en, pos] of spec.clues) {
    for (const cand of [vi.toLowerCase(), en.toLowerCase()]) {
      if (cand === text) return pos;
      const overlap = cand.split(/\s+/).filter(w => words.has(w)).length;
      if (overlap > bestScore) { bestScore = overlap; best = pos; }
    }
  }
  return best ?? 50;
}

/** Bot guesser: aim the dial at the clue reading + noise (σ ≈ 9). */
export function botDialTarget(s: GameState, bot: Player, rng: () => number = Math.random): number {
  return clamp(clueEstimate(s) + noise(rng) * 14);
}

/** Bot left/right call: compare its own clue reading with the locked
 *  dial — the side its reading falls on, with a small flip chance
 *  when the reading sits almost on the dial. */
export function botSide(s: GameState, bot: Player, rng: () => number = Math.random): Side {
  const est = clueEstimate(s) + noise(rng) * 10;
  const side: Side = est < s.dial ? 'left' : 'right';
  if (Math.abs(est - s.dial) < 4 && rng() < 0.3) return side === 'left' ? 'right' : 'left';
  return side;
}
