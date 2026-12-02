// Wavelength bot tests: bots clue from the bank, guess from the clue
// (never the target), and full bot tables finish both modes.
// Run: esbuild games/wavelength/bots.ts --bundle, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, giveClue, setDial, readyDial, voteSide, skipReveal,
  publicState, SPECTRA, pointsFor,
} from '../games/wavelength/logic.mjs';
import { botClueBankIdx, botDialTarget, botSide, clueEstimate } from '../games/wavelength/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 42;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id, team, isBot = true) => ({ id, name: id, isHost: id === 'p0', connected: true, team, isBot });
const mk = (count = 4, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i % 2));
  startGame(s, rng);
  return s;
};
const psychic = (s) => s.players.find(p => p.id === s.psychicId);
const guessersOf = (s) => s.players.filter(p => p.id !== s.psychicId && (s.mode === 'coop' || p.team === s.activeTeam));
const othersOf = (s) => s.players.filter(p => s.mode !== 'coop' && p.team !== s.activeTeam);

// One all-bot round driven exactly like the host engine drives bots.
const botRound = (s) => {
  assert.equal(s.stage, 'clue');
  assert.equal(giveClue(s, psychic(s), '', botClueBankIdx(s, rng)), true);
  for (const g of guessersOf(s)) setDial(s, g, botDialTarget(s, g, rng));
  for (const g of guessersOf(s)) readyDial(s, g, rng);
  if (s.mode === 'teams') for (const o of othersOf(s)) voteSide(s, o, botSide(s, o, rng), rng);
  assert.equal(s.stage, 'reveal');
  skipReveal(s, psychic(s), rng);
};

t('bot Psychic picks a bank clue near the target', () => {
  for (let k = 0; k < 30; k++) {
    const s = mk(4);
    const idx = botClueBankIdx(s, rng);
    const pos = SPECTRA[s.spectrumIdx].clues[idx][2];
    const best = Math.min(...SPECTRA[s.spectrumIdx].clues.map(c => Math.abs(c[2] - s.target)));
    assert.ok(Math.abs(pos - s.target) <= best + 25, `clue ${pos} vs target ${s.target}`);
  }
});

t('clueEstimate reads bank clues exactly, free text by overlap', () => {
  const s = mk(4);
  giveClue(s, psychic(s), '', 2);
  assert.equal(clueEstimate(s), SPECTRA[s.spectrumIdx].clues[2][2]);
  const s2 = mk(4);
  const clueText = SPECTRA[s2.spectrumIdx].clues[3][0];
  giveClue(s2, psychic(s2), clueText);
  assert.equal(clueEstimate(s2), SPECTRA[s2.spectrumIdx].clues[3][2]);
  const s3 = mk(4);
  giveClue(s3, psychic(s3), 'zzzz không khớp gì');
  assert.equal(clueEstimate(s3), 50);
});

t('bot guessers score points from bot clues (better than chance)', () => {
  let total = 0; let rounds = 0;
  for (let k = 0; k < 12; k++) {
    const s = mk(4);
    giveClue(s, psychic(s), '', botClueBankIdx(s, rng));
    const g = guessersOf(s)[0];
    const dial = botDialTarget(s, g, rng);
    total += pointsFor(dial, s.target);
    rounds++;
  }
  assert.ok(total / rounds >= 1.5, `avg points ${total / rounds}`);
});

t('botSide calls the side its reading falls on', () => {
  const s = mk(4);
  giveClue(s, psychic(s), '', botClueBankIdx(s, rng));
  const est = clueEstimate(s);
  setDial(s, guessersOf(s)[0], est + 30 > 100 ? est - 30 : est + 30);
  for (const g of guessersOf(s)) readyDial(s, g, rng);
  const o = othersOf(s)[0];
  const side = botSide(s, o, () => 0.5);
  assert.equal(side, est < s.dial ? 'left' : 'right');
});

t('full all-bot teams games finish with a winner (4, 8, 12 players)', () => {
  for (const count of [4, 8, 12]) {
    const s = mk(count);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 120) botRound(s);
    assert.equal(s.phase, 'results', `${count}p finished`);
    assert.ok(s.winner === 0 || s.winner === 1);
    assert.ok(Math.max(...s.scores) >= 10);
  }
});

t('full all-bot coop games finish (2, 3, 5 players)', () => {
  for (const count of [2, 3, 5]) {
    const s = mk(count, { mode: 'coop' });
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 60) botRound(s);
    assert.equal(s.phase, 'results', `${count}p coop finished`);
    assert.ok(s.rounds.length >= 7);
    assert.ok(s.scores[0] >= 0);
  }
});

t('bots never leak the target through publicState mid-round', () => {
  const s = mk(4);
  giveClue(s, psychic(s), '', botClueBankIdx(s, rng));
  const pub = publicState(s);
  assert.equal(pub.reveal, null);
  assert.ok(!('target' in pub));
});

console.log(`\n== ${n} wavelength bot tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
