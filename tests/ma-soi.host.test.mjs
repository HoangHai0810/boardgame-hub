// Ma Sói host-engine tests (v57 fixes). Run:
//   esbuild client/src/games/ma-soi/hostEngine.ts --bundle --format=esm --outfile=client/src/games/ma-soi/hostEngine.mjs
//   node tests/ma-soi.host.test.mjs
// then delete client/src/games/ma-soi/hostEngine.mjs.
import { strict as assert } from 'node:assert';
import { HostEngine, botDayDelayMs } from '../client/src/games/ma-soi/hostEngine.mjs';

let n = 0;
const engines = [];
const t = (name, fn) => {
  n++;
  try { fn(); console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; }
};
const hooks = () => ({ sendPub: () => {}, sendPriv: () => {} });
const mkEngine = (roles) => {
  const e = new HostEngine('ABCDE', hooks());
  engines.push(e);
  roles.forEach((r, i) => {
    const p = e.addPlayer('p' + i, 'P' + i, i === 0);
    p.role = r;
  });
  return e;
};
const night = (e, step, nightNo = 1) => { const s = e.state; s.phase = 'night'; s.nightStep = step; s.night = nightNo; };
const setVotes = (e, map) => {
  for (const [id, target] of Object.entries(map)) {
    const p = e.state.players.find(x => x.id === id);
    p.vote = target; p.hasVoted = true;
  }
};

t('bot day delay scales with the discussion setting', () => {
  assert.equal(botDayDelayMs(180000, () => 0), 27000); // 15% of 3:00
  assert.equal(botDayDelayMs(180000, () => 1), 90000); // 50% of 3:00
  assert.equal(botDayDelayMs(60000, () => 0), 9000); // 15% of 1:00
  assert.equal(botDayDelayMs(120000, () => 0.5), 39000); // 32.5% of 2:00
  assert.ok(botDayDelayMs(180000, () => 0.99) < 180000); // always well before the timer
});

t('wolfPass cannot undo a confirmation (lock holds)', () => {
  const e = mkEngine(['wolf', 'wolf', 'villager', 'villager', 'villager', 'villager']);
  night(e, 'wolves');
  const [w0, w1] = e.state.players;
  e.handle(w0, { action: 'wolfPick', targetId: 'p2' });
  e.handle(w0, { action: 'wolfConfirm' });
  assert.equal(e.state.wolfConfirmed.includes('p0'), true);
  e.handle(w0, { action: 'wolfPass' }); // must be a no-op for a locked wolf
  assert.equal(w0.wolfPick, 'p2');
  assert.equal(e.state.wolfConfirmed.includes('p0'), true);
  assert.equal(e.wolfPassed.has('p0'), false);
  assert.equal(e.state.nightStep, 'wolves'); // the lock also holds the step open
});

t('wolfPass retracts an unconfirmed pick and counts toward consensus', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'villager', 'villager', 'villager']);
  night(e, 'wolves');
  const [w0, w1] = e.state.players;
  e.handle(w0, { action: 'wolfPick', targetId: 'p3' });
  e.handle(w0, { action: 'wolfPass' });
  assert.equal(w0.wolfPick, null);
  assert.equal(e.wolfPassed.has('p0'), true);
  assert.equal(e.state.nightStep, 'wolves'); // packmate still to act
  e.handle(w1, { action: 'wolfPick', targetId: 'p4' });
  assert.equal(e.state.nightStep, 'seer'); // pass + pick settles the step
  assert.equal(e.state.wolfTarget, 'p4');
});

t('playAgain resets revealReady, night counter, chat and round state', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'guardian', 'villager', 'villager']);
  const s = e.state;
  s.phase = 'results'; s.round = 2; s.night = 4;
  s.revealReady = ['p0', 'p1']; s.dayReady = ['p0'];
  s.chat = [{ fromId: 'p0', fromName: 'P0', text: 'HELLO_ROUND1', ts: 1 }];
  s.wolfChat = [{ fromId: 'p0', fromName: 'P0', text: 'pack', ts: 1 }];
  s.wolfConfirmed = ['p0'];
  s.nightDeaths = [{ id: 'p4', name: 'P4', role: 'villager', cause: 'wolves' }];
  s.lastVoteOut = { id: 'p5', name: 'P5', role: 'villager', cause: 'vote' };
  s.voteTie = true; s.winner = 'wolves'; s.pendingHunterShot = 'p2';
  s.players[2].seerPeeks = [{ targetId: 'p0', isWolf: true }];
  s.players[0].wolfPick = 'p4';
  e.handle(s.players[0], { action: 'playAgain' });
  assert.equal(s.round, 3);
  assert.equal(s.phase, 'lobby');
  assert.equal(s.night, 0);
  assert.deepEqual(s.revealReady, []);
  assert.deepEqual(s.dayReady, []);
  assert.deepEqual(s.chat, []);
  assert.deepEqual(s.wolfChat, []);
  assert.deepEqual(s.wolfConfirmed, []);
  assert.deepEqual(s.nightDeaths, []);
  assert.equal(s.lastVoteOut, null);
  assert.equal(s.voteTie, false);
  assert.equal(s.winner, null);
  assert.equal(s.pendingHunterShot, null);
  assert.equal(s.nightStep, null);
  for (const p of s.players) {
    assert.equal(p.role, undefined);
    assert.equal(p.alive, true);
    assert.deepEqual(p.seerPeeks, []);
    assert.equal(p.wolfPick, null);
  }
});

t('startRound (results -> startGame) also resets stale round state', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'guardian', 'villager', 'villager']);
  const s = e.state;
  s.phase = 'results'; s.round = 1; s.night = 4;
  s.revealReady = ['p0', 'p1', 'p2', 'p3', 'p4'];
  s.chat = [{ fromId: 'p0', fromName: 'P0', text: 'HELLO_ROUND1', ts: 1 }];
  e.handle(s.players[0], { action: 'startGame' });
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'roleReveal');
  assert.equal(s.night, 0);
  assert.deepEqual(s.revealReady, []);
  assert.deepEqual(s.chat, []);
});

t('hunter voted out on the winning ballot shoots before results', () => {
  const e = mkEngine(['wolf', 'wolf', 'hunter', 'villager']);
  const s = e.state;
  s.phase = 'voting';
  setVotes(e, { p0: 'p2', p1: 'p2', p2: 'p0', p3: 'p2' });
  e.finishVoting();
  // Wolves reached parity (2 vs 1) AND the hunter died: the game must
  // NOT end yet — the hunter step runs first.
  assert.equal(s.phase, 'night');
  assert.equal(s.nightStep, 'hunter');
  assert.equal(s.pendingHunterShot, 'p2');
  assert.equal(s.winner, null);
  // The hunter shoots a wolf: 1 wolf vs 1 villager is still parity.
  e.handle(s.players[2], { action: 'hunterShoot', targetId: 'p0' });
  assert.equal(s.players[0].alive, false);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'wolves');
});

t('hunter shot can un-decide a wolves win (breaks parity)', () => {
  const e = mkEngine(['wolf', 'wolf', 'hunter', 'villager', 'villager']);
  const s = e.state;
  s.phase = 'voting';
  setVotes(e, { p0: 'p2', p1: 'p2', p2: 'p0', p3: 'p2', p4: 'p2' });
  e.finishVoting();
  assert.equal(s.phase, 'night');
  assert.equal(s.nightStep, 'hunter');
  // Hunter shoots a wolf: 1 wolf vs 2 villagers — no winner anymore.
  e.handle(s.players[2], { action: 'hunterShoot', targetId: 'p0' });
  assert.equal(s.phase, 'night');
  assert.equal(s.nightStep, 'wolves');
  assert.equal(s.winner, null);
});

t('hunter killed at night shoots before a night-ending win; pass ends it', () => {
  const e = mkEngine(['wolf', 'wolf', 'hunter', 'villager']);
  const s = e.state;
  night(e, 'witch');
  s.wolfTarget = 'p2'; // wolves eat the hunter
  e.advanceNightStep(); // witch step ends the night
  assert.equal(s.phase, 'night');
  assert.equal(s.nightStep, 'hunter');
  assert.equal(s.players[2].alive, false);
  // The hunter passes: the already-decided wolves win now lands.
  e.handle(s.players[2], { action: 'hunterPass' });
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'wolves');
});

t('disconnect of the seer advances the seer step at once (no 30s stall)', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'guardian', 'villager', 'villager']);
  night(e, 'seer');
  e.disconnect('p2');
  assert.equal(e.state.players[2].connected, false);
  assert.equal(e.state.nightStep, 'guardian');
});

t('disconnect of a wolf counts as a pass; step advances when settled', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'villager', 'villager', 'villager']);
  night(e, 'wolves');
  e.handle(e.state.players[0], { action: 'wolfPick', targetId: 'p3' });
  assert.equal(e.state.nightStep, 'wolves'); // other wolf still to act
  e.disconnect('p1'); // departs without picking -> counts as passed
  assert.equal(e.state.nightStep, 'seer');
});

t('disconnect re-checks the day quorum instead of waiting out the timer', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'guardian', 'villager', 'villager']);
  const s = e.state;
  s.phase = 'day';
  s.dayReady = ['p0', 'p1', 'p2', 'p3', 'p4']; // everyone but p5 ready
  e.disconnect('p5');
  assert.equal(s.phase, 'voting');
});

t('disconnect re-checks the reveal quorum', () => {
  const e = mkEngine(['wolf', 'wolf', 'seer', 'guardian', 'villager', 'villager']);
  const s = e.state;
  s.phase = 'roleReveal';
  s.revealReady = ['p0', 'p1', 'p2', 'p3', 'p4']; // everyone but p5 ready
  e.disconnect('p5');
  assert.equal(s.phase, 'night');
});

for (const e of engines) e.dispose();
console.log(`== ${n} ma-soi host tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
