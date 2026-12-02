// Wavelength engine unit tests.
// Run: esbuild games/wavelength/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, giveClue, setDial, readyDial, voteSide, skipReveal,
  autoStep, markReady, publicState, privateState, pointsFor, coopResult,
  clueError, nearestBankClue, startError, effectiveMode, switchTeam, shuffleTeams,
  psychicSilenced,
  SPECTRA, MIN_PLAYERS, MAX_PLAYERS, WIN_SCORE, COOP_START_CARDS,
  ZONE_CENTER, ZONE_INNER, ZONE_OUTER,
} from '../games/wavelength/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: shuffle is stable, target = 10 + 0*80 = 10.
const rng0 = () => 0;
const mkPlayer = (id, team) => ({ id, name: id, isHost: id === 'p0', connected: true, team });
const mk = (count = 4, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i % 2));
  startGame(s, rng0);
  return s;
};
const psychic = (s) => s.players.find(p => p.id === s.psychicId);
const guessersOf = (s) => s.players.filter(p => p.id !== s.psychicId && (s.mode === 'coop' || p.team === s.activeTeam));
const othersOf = (s) => s.players.filter(p => s.mode !== 'coop' && p.team !== s.activeTeam);
// Play one full round: psychic clues from the bank, guessers put the
// dial at `dial` and ready up, the other team votes `side`.
const playRound = (s, dial, side = 'left') => {
  assert.equal(s.stage, 'clue');
  assert.equal(giveClue(s, psychic(s), '', nearestBankClue(s)), true);
  assert.equal(s.stage, 'guess');
  for (const g of guessersOf(s)) setDial(s, g, dial);
  for (const g of guessersOf(s)) readyDial(s, g, rng0);
  if (s.mode === 'teams') {
    assert.equal(s.stage, 'leftright');
    for (const o of othersOf(s)) voteSide(s, o, side, rng0);
  }
  assert.equal(s.stage, 'reveal');
  return s.rounds[s.rounds.length - 1];
};
const next = (s) => { assert.equal(skipReveal(s, psychic(s), rng0), true); };

t('constants + spectrum bank shape', () => {
  assert.equal(MIN_PLAYERS, 2);
  assert.equal(MAX_PLAYERS, 12);
  assert.equal(WIN_SCORE, 10);
  assert.equal(COOP_START_CARDS, 7);
  assert.ok(SPECTRA.length >= 60, `spectra=${SPECTRA.length}`);
  for (const sp of SPECTRA) {
    assert.equal(sp.vi.length, 2); assert.equal(sp.en.length, 2);
    assert.ok(sp.clues.length >= 6, 'bank clues');
    for (const c of sp.clues) { assert.ok(c[2] >= 0 && c[2] <= 100); assert.ok(c[0] && c[1]); }
  }
});

t('pointsFor: wedges and edge-scores-better', () => {
  assert.equal(pointsFor(50, 50), 4);
  assert.equal(pointsFor(50 + ZONE_CENTER, 50), 4);
  assert.equal(pointsFor(50 - ZONE_CENTER, 50), 4);
  assert.equal(pointsFor(50 + ZONE_CENTER + 0.1, 50), 3);
  assert.equal(pointsFor(50 + ZONE_INNER, 50), 3);
  assert.equal(pointsFor(50 + ZONE_INNER + 0.1, 50), 2);
  assert.equal(pointsFor(50 + ZONE_OUTER, 50), 2);
  assert.equal(pointsFor(50 + ZONE_OUTER + 0.1, 50), 0);
  assert.equal(pointsFor(0, 90), 0);
});

t('coopResult: official chart boundaries', () => {
  assert.equal(coopResult(0).en, "Are you sure it's plugged in?");
  assert.equal(coopResult(3).en, "Are you sure it's plugged in?");
  assert.equal(coopResult(4).en, 'Try turning it off and back on again');
  assert.equal(coopResult(7).en, 'Blow into the bottom of the device');
  assert.equal(coopResult(10).en, 'Not bad! Not great, but not bad');
  assert.equal(coopResult(13).en, 'So close');
  assert.equal(coopResult(16).en, 'You won!');
  assert.equal(coopResult(19).en, "You're on the same… wavelength");
  assert.equal(coopResult(22).en, 'Galaxy brain');
  assert.equal(coopResult(25).en, 'Insane');
  assert.equal(coopResult(40).en, 'Insane');
});

t('startGame teams: first team 0, second team 1, clue stage opens', () => {
  const s = mk(4);
  assert.equal(s.mode, 'teams');
  assert.deepEqual(s.scores, [0, 1]);
  assert.equal(s.activeTeam, 0);
  assert.equal(s.stage, 'clue');
  assert.equal(s.target, 10); // rng0
  assert.equal(psychic(s).team, 0);
});

t('startGame: under 4 players forces coop; coop starts with 7 cards', () => {
  const s = mk(3);
  assert.equal(s.mode, 'coop');
  assert.equal(s.cardsLeft, 7);
  assert.deepEqual(s.scores, [0, 0]);
  const s2 = mk(6, { mode: 'coop' });
  assert.equal(s2.mode, 'coop');
  assert.equal(effectiveMode(s2), 'coop');
});

t('startError: player minimum and team balance', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0', 0));
  assert.equal(startError(s), 'needPlayers');
  s.players.push(mkPlayer('p1', 0), mkPlayer('p2', 0), mkPlayer('p3', 0));
  assert.equal(startError(s), 'needTeams');
  s.players[3].team = 1;
  assert.equal(startError(s), 'needTeams'); // team 1 has 1
  s.players[2].team = 1;
  assert.equal(startError(s), null);
});

t('switchTeam + shuffleTeams only in lobby', () => {
  const s = createGame('ABCDE');
  for (let i = 0; i < 4; i++) s.players.push(mkPlayer('p' + i, 0));
  assert.equal(switchTeam(s, s.players[0]), true);
  assert.equal(s.players[0].team, 1);
  assert.equal(shuffleTeams(s, rng0), true);
  assert.equal(s.players.filter(p => p.team === 0).length, 2);
  startGame(s, rng0);
  assert.equal(switchTeam(s, s.players[0]), false);
});

t('clueError: digits and pole words rejected, plain clue ok', () => {
  const s = mk(4);
  const spec = SPECTRA[s.spectrumIdx];
  assert.equal(clueError(s, ''), 'empty');
  assert.equal(clueError(s, 'số 5'), 'digit');
  assert.equal(clueError(s, spec.vi[0]), 'pole');
  assert.equal(clueError(s, `rất ${spec.en[1].toLowerCase()}`), 'pole');
  assert.equal(clueError(s, 'cà phê'), null);
});

t('giveClue: only the Psychic, typed or bank', () => {
  const s = mk(4);
  const other = s.players.find(p => p.id !== s.psychicId);
  assert.equal(giveClue(s, other, 'cà phê'), false);
  assert.equal(giveClue(s, psychic(s), 'số 5'), false);
  assert.equal(giveClue(s, psychic(s), 'cà phê'), true);
  assert.equal(s.stage, 'guess');
  assert.equal(s.clueText, 'cà phê');
  assert.equal(s.clueBankIdx, null);
});

t('setDial: guessers only — Psychic and opponents locked out', () => {
  const s = mk(4);
  giveClue(s, psychic(s), 'cà phê');
  assert.equal(setDial(s, psychic(s), 30), false);
  const opp = othersOf(s)[0];
  assert.equal(setDial(s, opp, 30), false);
  const g = guessersOf(s)[0];
  assert.equal(setDial(s, g, 33.33), true);
  assert.equal(s.dial, 33.3);
  assert.equal(setDial(s, g, 250), true);
  assert.equal(s.dial, 100);
});

t('readyDial: locks only when every connected guesser is ready', () => {
  const s = mk(6);
  giveClue(s, psychic(s), 'cà phê');
  const gs = guessersOf(s);
  assert.equal(gs.length, 2);
  readyDial(s, gs[0], rng0);
  assert.equal(s.stage, 'guess');
  readyDial(s, gs[1], rng0);
  assert.equal(s.stage, 'leftright');
});

t('bullseye: 4 points and blocks the left/right point', () => {
  const s = mk(4);
  const r = playRound(s, s.target, 'left');
  assert.equal(r.points, 4);
  assert.equal(r.lrPoint, false);
  assert.deepEqual(s.scores, [4, 1]);
});

t('inner wedge: 3 points, correct side call scores 1', () => {
  const s = mk(4);
  // target=10, dial=15 -> 3 pts; target is LEFT of the dial.
  const r = playRound(s, 15, 'left');
  assert.equal(r.points, 3);
  assert.equal(r.lrPoint, true);
  assert.deepEqual(s.scores, [3, 2]);
});

t('wrong side call scores nothing; outside the target scores 0', () => {
  const s = mk(4);
  const r = playRound(s, 60, 'left'); // target 10 is left of 60 -> left is correct
  assert.equal(r.points, 0);
  assert.equal(r.lrPoint, true);
  next(s);
  assert.equal(s.activeTeam, 1);
  const r2 = playRound(s, 60, 'right'); // target 10 still left -> right is wrong
  assert.equal(r2.lrPoint, false);
});

t('left/right tie goes to the earliest-seated voter', () => {
  const s = mk(6); // teams of 3
  giveClue(s, psychic(s), 'cà phê');
  for (const g of guessersOf(s)) { setDial(s, g, 15); readyDial(s, g, rng0); }
  const os = othersOf(s);
  assert.equal(os.length, 3);
  voteSide(s, os[0], 'right', rng0);
  voteSide(s, os[1], 'left', rng0);
  voteSide(s, os[2], 'left', rng0);
  const r = s.rounds[s.rounds.length - 1];
  assert.equal(r.lrCall, 'left'); // 2-1 majority
  // Now a true tie needs an even voter count: 4 players, 2 voters.
  const s2 = mk(4);
  giveClue(s2, psychic(s2), 'cà phê');
  for (const g of guessersOf(s2)) { setDial(s2, g, 15); readyDial(s2, g, rng0); }
  const os2 = othersOf(s2);
  voteSide(s2, os2[0], 'right', rng0);
  voteSide(s2, os2[1], 'left', rng0);
  const r2 = s2.rounds[s2.rounds.length - 1];
  assert.equal(r2.lrCall, 'right'); // earliest voter breaks the tie
});

t('catch-up: score 4 while still behind -> same team again', () => {
  const s = mk(4);
  // Team 1 leads 9-0. Team 0 bullseyes -> 4-9, still behind.
  s.scores = [0, 9];
  const r = playRound(s, s.target, 'left');
  assert.equal(r.catchUp, true);
  next(s);
  assert.equal(s.activeTeam, 0);
  assert.equal(s.phase, 'playing');
});

t('no catch-up when the bullseye takes the lead', () => {
  const s = mk(4);
  s.scores = [3, 4];
  const r = playRound(s, s.target, 'left'); // 7-4 now
  assert.equal(r.catchUp, false);
  next(s);
  assert.equal(s.activeTeam, 1);
});

t('win: reaching 10 with the higher score ends the game', () => {
  const s = mk(4);
  s.scores = [8, 5];
  playRound(s, s.target, 'left'); // 12-5
  next(s);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 0);
});

t('win: both over 10, higher score wins (left/right point counts)', () => {
  const s = mk(4);
  s.scores = [9, 10];
  // Team 0 scores 3 (dial 15), team 1 calls left correctly -> 12-11.
  playRound(s, 15, 'left');
  next(s);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 0);
});

t('tie at 10+ goes to paired sudden death; second turn can overtake', () => {
  const s = mk(4);
  s.scores = [7, 10];
  playRound(s, 15, 'right'); // team0 +3 -> 10-10, wrong side call
  next(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.suddenDeath, true);
  assert.equal(s.activeTeam, 1);
  // Sudden-death turn 1: team 1 scores 2, team 0 calls correctly (+1).
  // The pair is incomplete, so the game must NOT end here.
  const r = playRound(s, s.target + 10, 'left');
  assert.equal(r.points, 2);
  assert.equal(r.lrPoint, true);
  next(s);
  assert.equal(s.phase, 'playing');
  assert.deepEqual(s.sdGains, [1, 2]);
  assert.equal(s.activeTeam, 0);
  // Sudden-death turn 2: team 0 bullseyes (left/right blocked).
  // Pair gains 5-2, so team 0 wins the pair and the game.
  playRound(s, s.target, 'left');
  next(s);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 0);
});

t('sudden death: one bullseye turn alone never ends the game', () => {
  const s = mk(4);
  s.scores = [7, 10];
  playRound(s, 15, 'right'); // 10-10 -> sudden death, team 1 to play
  next(s);
  playRound(s, s.target, 'left'); // team 1 bullseye, gains 0-4
  next(s);
  assert.equal(s.phase, 'playing');
  assert.deepEqual(s.sdGains, [0, 4]);
  playRound(s, s.target, 'left'); // team 0 bullseye, pair tied 4-4
  next(s);
  assert.equal(s.phase, 'playing');
  assert.deepEqual(s.sdGains, [0, 0]); // new pair
  playRound(s, 15, 'left'); // team 1 +3, team 0 left/right +1 -> 1-3
  next(s);
  assert.equal(s.phase, 'playing');
  playRound(s, 60, 'right'); // team 0 misses, wrong call -> pair 1-3
  next(s);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 1);
});

t('sudden death with a tied pair plays another pair', () => {
  const s = mk(4);
  s.scores = [10, 10];
  s.suddenDeath = true;
  playRound(s, 60, 'right'); // 0 pts, wrong call -> gains 0-0
  next(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.suddenDeath, true);
  playRound(s, 60, 'right'); // pair complete at 0-0 -> another pair
  next(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.suddenDeath, true);
  assert.deepEqual(s.sdGains, [0, 0]);
  assert.deepEqual(s.sdTurns, [false, false]);
  playRound(s, s.target, 'left'); // bullseye -> gains 4-0
  next(s);
  assert.equal(s.phase, 'playing');
  playRound(s, 60, 'right'); // pair 4-0 decides
  next(s);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 0);
});

t('psychic silence: silenced from target sight until the reveal', () => {
  const s = mk(4);
  const psy = psychic(s);
  const other = s.players.find(p => p.id !== psy.id);
  assert.equal(s.stage, 'clue');
  assert.equal(psychicSilenced(s, psy.id), true);
  assert.equal(psychicSilenced(s, other.id), false);
  giveClue(s, psy, '', nearestBankClue(s));
  assert.equal(s.stage, 'guess');
  assert.equal(psychicSilenced(s, psy.id), true);
  for (const g of guessersOf(s)) { setDial(s, g, 50); readyDial(s, g, rng0); }
  assert.equal(s.stage, 'leftright');
  assert.equal(psychicSilenced(s, psy.id), true);
  for (const o of othersOf(s)) voteSide(s, o, 'left', rng0);
  assert.equal(s.stage, 'reveal');
  assert.equal(psychicSilenced(s, psy.id), false);
});

t('coop: center scores 3 and adds a card; no left/right stage', () => {
  const s = mk(2);
  assert.equal(s.mode, 'coop');
  const r = playRound(s, s.target);
  assert.equal(r.points, 3);
  assert.equal(r.lrCall, null);
  assert.equal(s.scores[0], 3);
  assert.equal(s.cardsLeft, 7); // -1 played, +1 bonus
  next(s);
  const r2 = playRound(s, s.target + 10);
  assert.equal(r2.points, 2);
  assert.equal(s.cardsLeft, 6);
});

t('coop: game ends when the deck runs out, score can pass 24', () => {
  const s = mk(2);
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 40) {
    // Bullseye the first 3 rounds (deck grows), then miss.
    const dial = s.rounds.length < 3 ? s.target : 95;
    playRound(s, dial);
    next(s);
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.rounds.length, 10); // 7 + 3 bonus cards
  assert.equal(s.scores[0], 9);
  assert.equal(coopResult(s.scores[0]).en, 'Blow into the bottom of the device');
});

t('psychic rotation: each team cycles its members', () => {
  const s = mk(4);
  const first = s.psychicId;
  playRound(s, 60, 'left'); next(s);
  const second = s.psychicId;
  assert.notEqual(second, first);
  playRound(s, 60, 'left'); next(s);
  // Back to team 0: the OTHER member of team 0 is Psychic now.
  assert.equal(s.activeTeam, 0);
  assert.notEqual(s.psychicId, first);
});

t('autoStep clue: bank clue nearest the target goes out', () => {
  const s = mk(4);
  autoStep(s, rng0);
  assert.equal(s.stage, 'guess');
  assert.equal(s.clueBankIdx, nearestBankClue(s));
});

t('autoStep guess: dial locks where it stands', () => {
  const s = mk(4);
  giveClue(s, psychic(s), 'cà phê');
  setDial(s, guessersOf(s)[0], 42);
  autoStep(s, rng0);
  assert.equal(s.stage, 'leftright');
  assert.equal(s.dial, 42);
});

t('autoStep leftright: resolves with votes cast, no votes = no bonus', () => {
  const s = mk(4);
  giveClue(s, psychic(s), 'cà phê');
  for (const g of guessersOf(s)) { setDial(s, g, 15); readyDial(s, g, rng0); }
  autoStep(s, rng0);
  const r = s.rounds[s.rounds.length - 1];
  assert.equal(r.lrCall, null);
  assert.equal(r.lrPoint, false);
});

t('markReady: disconnected guesser does not hold the dial', () => {
  const s = mk(4);
  giveClue(s, psychic(s), 'cà phê');
  const gs = guessersOf(s);
  gs[0].connected = false;
  markReady(s, gs[0].id, rng0);
  assert.equal(s.stage, 'leftright');
});

t('publicState hides the target and votes before the reveal', () => {
  const s = mk(4);
  let pub = publicState(s);
  assert.equal(pub.reveal, null);
  assert.ok(!('target' in pub));
  giveClue(s, psychic(s), 'cà phê');
  for (const g of guessersOf(s)) { setDial(s, g, 15); readyDial(s, g, rng0); }
  voteSide(s, othersOf(s)[0], 'left', rng0);
  pub = publicState(s);
  assert.deepEqual(pub.lrVotedIds.length, 1);
  assert.ok(!JSON.stringify(pub).includes('"target"'), 'no target key anywhere');
  assert.ok(!JSON.stringify(pub.rounds).includes('"target":10'), 'rounds carry no live target');
});

t('privateState: only the Psychic receives the target', () => {
  const s = mk(4);
  const p = psychic(s);
  assert.equal(privateState(s, p).target, s.target);
  const other = s.players.find(x => x.id !== p.id);
  assert.equal(privateState(s, other).target, null);
});

t('reveal exposes the round record incl. target', () => {
  const s = mk(4);
  playRound(s, 15, 'left');
  const pub = publicState(s);
  assert.equal(pub.reveal.target, 10);
  assert.equal(pub.reveal.dial, 15);
  assert.equal(pub.reveal.points, 3);
});

t('full scripted teams game reaches a winner', () => {
  const s = mk(4);
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 60) {
    // Active team always bullseyes: 0-1 -> 4-1 -> 5-4 -> 9-4 -> 9-8 -> 13-8
    playRound(s, s.target, 'left');
    next(s);
  }
  assert.equal(s.phase, 'results');
  assert.ok(s.winner === 0 || s.winner === 1);
  assert.ok(Math.max(...s.scores) >= 10);
});

console.log(`\n== ${n} wavelength logic tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
