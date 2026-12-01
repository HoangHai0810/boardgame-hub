// The Resistance engine unit tests.
// Run: esbuild games/the-resistance/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, proposeTeam, vote, playMission, autoStep,
  markVoted, markPlayed, publicState, privateState,
  ROLE_TABLE, TEAM_SIZES, teamSizeFor, failsNeeded,
  MIN_PLAYERS, MAX_PLAYERS, MISSION_COUNT, REJECT_LIMIT, WIN_MISSIONS,
} from '../games/the-resistance/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// rng 0: deterministic shuffle AND the first leader is always p0
// (Math.floor(0 * n) = 0), so tests can reason about the leader.
const rng = () => 0;
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, role: null });
const mk = (count = 5, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  startGame(s, rng);
  return s;
};
const leader = (s) => s.players.find(p => p.id === s.leaderId);
const spies = (s) => s.players.filter(p => p.role === 'spy');
const res = (s) => s.players.filter(p => p.role === 'resistance');
// Propose the first `size` players (starting at the leader) and get
// every connected player to approve, landing in the mission stage.
const proposeAndApprove = (s, team) => {
  const size = teamSizeFor(s.players.length, s.missionIndex);
  const t2 = team ?? s.players.slice(0, size).map(p => p.id);
  assert.equal(proposeTeam(s, leader(s), t2, rng), true);
  for (const p of s.players) vote(s, p, 'approve', rng);
  assert.equal(s.stage, 'mission');
  return t2;
};
// Play the mission: everyone on the team plays `card` (spies may fail,
// resistance is forced to success by the engine).
const playAll = (s, spyCard = 'success') => {
  for (const id of [...(s.proposedTeam ?? [])]) {
    const p = s.players.find(x => x.id === id);
    playMission(s, p, p.role === 'spy' ? spyCard : 'success', rng);
  }
};

t('tables: role counts + team sizes match the official rulebook', () => {
  assert.deepEqual(ROLE_TABLE, {
    5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4],
  });
  assert.deepEqual(TEAM_SIZES, {
    5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4],
    8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5],
  });
  assert.equal(MIN_PLAYERS, 5);
  assert.equal(MAX_PLAYERS, 10);
  assert.equal(MISSION_COUNT, 5);
  assert.equal(REJECT_LIMIT, 5);
  assert.equal(WIN_MISSIONS, 3);
});

t('startGame deals the right role mix and a random first leader', () => {
  for (const count of [5, 6, 7, 8, 9, 10]) {
    const s = mk(count);
    const [nRes, nSpy] = ROLE_TABLE[count];
    assert.equal(s.players.filter(p => p.role === 'resistance').length, nRes, `${count}p resistance`);
    assert.equal(s.players.filter(p => p.role === 'spy').length, nSpy, `${count}p spies`);
    assert.equal(s.phase, 'playing');
    assert.equal(s.stage, 'propose');
    assert.equal(s.missionIndex, 0);
    assert.equal(s.rejectCount, 0);
    assert.ok(s.leaderId);
  }
});

t('failsNeeded: 2 on mission 4 at 7+ players, 1 everywhere else', () => {
  for (const count of [5, 6]) for (let m = 0; m < 5; m++) assert.equal(failsNeeded(count, m), 1);
  for (const count of [7, 8, 9, 10]) {
    for (let m = 0; m < 5; m++) assert.equal(failsNeeded(count, m), m === 3 ? 2 : 1);
  }
});

t('proposeTeam validates leader, size, duplicates and membership', () => {
  const s = mk(5);
  const size = teamSizeFor(5, 0);
  assert.equal(size, 2);
  const nonLeader = s.players.find(p => p.id !== s.leaderId);
  assert.equal(proposeTeam(s, nonLeader, ['p0', 'p1'], rng), false);
  assert.equal(proposeTeam(s, leader(s), ['p0'], rng), false);
  assert.equal(proposeTeam(s, leader(s), ['p0', 'p1', 'p2'], rng), false);
  assert.equal(proposeTeam(s, leader(s), ['p0', 'p0'], rng), false);
  assert.equal(proposeTeam(s, leader(s), ['p0', 'nope'], rng), false);
  assert.equal(proposeTeam(s, leader(s), ['p0', 'p1'], rng), true);
  assert.deepEqual(s.proposedTeam, ['p0', 'p1']);
  assert.equal(s.stage, 'vote');
});

t('vote: majority approves, tie rejects, leader passes clockwise', () => {
  const s = mk(5);
  const firstLeader = s.leaderId;
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  // 5 players: 2 approve vs 3 reject -> rejected.
  vote(s, s.players[0], 'approve', rng);
  vote(s, s.players[1], 'approve', rng);
  vote(s, s.players[2], 'reject', rng);
  vote(s, s.players[3], 'reject', rng);
  assert.equal(s.stage, 'vote');
  vote(s, s.players[4], 'reject', rng);
  assert.equal(s.stage, 'propose');
  assert.equal(s.rejectCount, 1);
  assert.notEqual(s.leaderId, firstLeader);
  assert.equal(s.leaderId, s.players[(s.players.findIndex(p => p.id === firstLeader) + 1) % 5].id);
  assert.equal(s.proposedTeam, null);
});

t('vote: tie is a rejection (2 approve vs 2 reject at 4 voters is impossible — 5p tie needs 2-2 with one abstention impossible, so use 6p 3-3)', () => {
  const s = mk(6);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  vote(s, s.players[0], 'approve', rng);
  vote(s, s.players[1], 'approve', rng);
  vote(s, s.players[2], 'approve', rng);
  vote(s, s.players[3], 'reject', rng);
  vote(s, s.players[4], 'reject', rng);
  vote(s, s.players[5], 'reject', rng);
  assert.equal(s.stage, 'propose');
  assert.equal(s.rejectCount, 1);
});

t('vote: 3-2 approve passes into the mission phase', () => {
  const s = mk(5);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  vote(s, s.players[0], 'approve', rng);
  vote(s, s.players[1], 'approve', rng);
  vote(s, s.players[2], 'approve', rng);
  vote(s, s.players[3], 'reject', rng);
  vote(s, s.players[4], 'reject', rng);
  assert.equal(s.stage, 'mission');
  assert.equal(s.rejectCount, 0);
});

t('vote: a player cannot vote twice, and votes are recorded', () => {
  const s = mk(5);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  assert.equal(vote(s, s.players[0], 'approve', rng), true);
  assert.equal(vote(s, s.players[0], 'reject', rng), false);
  assert.equal(s.votes['p0'], 'approve');
});

t('vote: five consecutive rejections in one mission → spies win', () => {
  const s = mk(5);
  for (let i = 0; i < 4; i++) {
    proposeTeam(s, leader(s), s.players.slice(0, 2).map(p => p.id), rng);
    for (const p of s.players) vote(s, p, 'reject', rng);
    assert.equal(s.stage, 'propose');
    assert.equal(s.rejectCount, i + 1);
  }
  proposeTeam(s, leader(s), s.players.slice(0, 2).map(p => p.id), rng);
  for (const p of s.players) vote(s, p, 'reject', rng);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'spies');
  assert.equal(s.rejectCount, 5);
});

t('vote: reject count resets when a new mission starts', () => {
  const s = mk(5);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  for (const p of s.players) vote(s, p, 'reject', rng);
  assert.equal(s.rejectCount, 1);
  proposeAndApprove(s);
  playAll(s);
  assert.equal(s.missionIndex, 1);
  assert.equal(s.rejectCount, 0);
});

t('mission: resistance cannot play Fail; spy may play either', () => {
  const s = mk(5);
  const spy = spies(s)[0];
  const r = res(s)[0];
  const team = proposeAndApprove(s, [spy.id, r.id]);
  assert.equal(playMission(s, r, 'fail', rng), false);
  assert.equal(playMission(s, r, 'success', rng), true);
  assert.equal(playMission(s, spy, 'fail', rng), true);
  assert.equal(s.missions[0].result, 'fail');
});

t('mission: one Fail fails the mission; zero Fails succeeds it', () => {
  const s = mk(5);
  // Find a spy and put them on the team so a Fail is possible.
  const spy = spies(s)[0];
  const team = [spy.id, ...res(s).slice(0, 1).map(p => p.id)];
  proposeAndApprove(s, team);
  playMission(s, spy, 'fail', rng);
  playMission(s, res(s).find(p => team.includes(p.id)), 'success', rng);
  assert.equal(s.missions[0].result, 'fail');
  assert.equal(s.missions[0].fails, 1);
  assert.equal(s.missionIndex, 1);
  // Next mission, all success.
  proposeAndApprove(s);
  playAll(s, 'success');
  assert.equal(s.missions[1].result, 'success');
  assert.equal(s.missions[1].fails, 0);
});

t('mission: mission 4 at 7 players needs 2 Fails to fail', () => {
  const s = mk(7);
  // Reach mission 4 without ending the game: fail M1, win M2 + M3
  // (1 fail, 2 successes — nobody has 3 yet).
  const spy0 = spies(s)[0];
  proposeAndApprove(s, [spy0.id, ...res(s).slice(0, 1).map(p => p.id)]);
  playMission(s, spy0, 'fail', rng);
  playMission(s, res(s).find(p => p.id !== spy0.id && s.proposedTeam.includes(p.id)), 'success', rng);
  assert.equal(s.missions[0].result, 'fail');
  for (let m = 1; m < 3; m++) { proposeAndApprove(s); playAll(s, 'success'); }
  assert.equal(s.missionIndex, 3);
  assert.equal(teamSizeFor(7, 3), 4);
  // Team with exactly 1 spy failing -> mission still succeeds.
  const spy1 = spies(s)[0];
  const team = [spy1.id, ...res(s).slice(0, 3).map(p => p.id)];
  proposeAndApprove(s, team);
  playMission(s, spy1, 'fail', rng);
  for (const id of team.slice(1)) playMission(s, s.players.find(p => p.id === id), 'success', rng);
  assert.equal(s.missions[3].result, 'success');
  assert.equal(s.missions[3].fails, 1);
});

t('mission: mission 4 at 7 players fails with 2 Fails', () => {
  const s = mk(7);
  const spy0 = spies(s)[0];
  proposeAndApprove(s, [spy0.id, ...res(s).slice(0, 1).map(p => p.id)]);
  playMission(s, spy0, 'fail', rng);
  playMission(s, res(s).find(p => p.id !== spy0.id && s.proposedTeam.includes(p.id)), 'success', rng);
  assert.equal(s.missions[0].result, 'fail');
  for (let m = 1; m < 3; m++) { proposeAndApprove(s); playAll(s, 'success'); }
  assert.equal(s.missionIndex, 3);
  const [spy1, spy2] = spies(s);
  const team = [spy1.id, spy2.id, ...res(s).slice(0, 2).map(p => p.id)];
  proposeAndApprove(s, team);
  playMission(s, spy1, 'fail', rng);
  playMission(s, spy2, 'fail', rng);
  for (const id of team.slice(2)) playMission(s, s.players.find(p => p.id === id), 'success', rng);
  assert.equal(s.missions[3].result, 'fail');
  assert.equal(s.missions[3].fails, 2);
});

t('mission: only team members may play; no double play', () => {
  const s = mk(5);
  const team = proposeAndApprove(s);
  const outsider = s.players.find(p => !team.includes(p.id));
  assert.equal(playMission(s, outsider, 'success', rng), false);
  const member = s.players.find(p => p.id === team[0]);
  assert.equal(playMission(s, member, 'success', rng), true);
  assert.equal(playMission(s, member, 'success', rng), false);
});

t('mission: leader passes clockwise after each mission', () => {
  const s = mk(5);
  const l0 = s.leaderId;
  proposeAndApprove(s);
  playAll(s);
  assert.equal(s.missionIndex, 1);
  assert.equal(s.leaderId, s.players[(s.players.findIndex(p => p.id === l0) + 1) % 5].id);
});

t('win: three successful missions → Resistance wins', () => {
  const s = mk(5);
  for (let m = 0; m < 3; m++) { proposeAndApprove(s); playAll(s, 'success'); }
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'resistance');
  assert.equal(s.missions.filter(m => m.result === 'success').length, 3);
});

t('win: three failed missions → Spies win', () => {
  const s = mk(5);
  for (let m = 0; m < 3; m++) {
    const spy = spies(s)[0];
    const team = [spy.id, ...res(s).slice(0, teamSizeFor(5, m) - 1).map(p => p.id)];
    proposeAndApprove(s, team);
    playMission(s, spy, 'fail', rng);
    for (const id of team.slice(1)) playMission(s, s.players.find(p => p.id === id), 'success', rng);
    assert.equal(s.missions[m].result, 'fail');
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'spies');
});

t('full scripted game: 5p, mixed results, Resistance wins 3-2', () => {
  const s = mk(5);
  // M1 fail, M2 success, M3 fail, M4 success, M5 success -> 3-2 Resistance.
  const script = ['fail', 'success', 'fail', 'success', 'success'];
  for (let m = 0; m < 5; m++) {
    const spy = spies(s)[0];
    const size = teamSizeFor(5, m);
    const team = script[m] === 'fail'
      ? [spy.id, ...res(s).slice(0, size - 1).map(p => p.id)]
      : s.players.slice(0, size).map(p => p.id);
    proposeAndApprove(s, team);
    if (script[m] === 'fail') {
      playMission(s, spy, 'fail', rng);
      for (const id of team.slice(1)) playMission(s, s.players.find(p => p.id === id), 'success', rng);
    } else {
      playAll(s, 'success');
    }
    assert.equal(s.missions[m].result, script[m]);
    if (m < 4) assert.equal(s.phase, 'playing');
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'resistance');
});

t('autoStep propose: leader + next seats clockwise fill the team', () => {
  const s = mk(5);
  autoStep(s, rng);
  assert.equal(s.stage, 'vote');
  assert.equal(s.proposedTeam.length, 2);
  assert.ok(s.proposedTeam.includes(s.leaderId));
});

t('autoStep vote: everyone left approves and the vote resolves', () => {
  const s = mk(5);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  vote(s, s.players[0], 'reject', rng);
  autoStep(s, rng);
  assert.equal(s.stage, 'mission');
});

t('autoStep mission: everyone left plays Success', () => {
  const s = mk(5);
  const team = proposeAndApprove(s);
  const spy = spies(s).find(p => team.includes(p.id));
  if (spy) playMission(s, spy, 'success', rng);
  autoStep(s, rng);
  assert.equal(s.missions[0].result, 'success');
  assert.equal(s.stage, 'propose');
});

t('markVoted: a disconnected voter defaults to Approve and can close the vote', () => {
  const s = mk(5);
  proposeTeam(s, leader(s), ['p0', 'p1'], rng);
  for (const p of s.players.slice(0, 4)) vote(s, p, 'reject', rng);
  // p4 "disconnects": markVoted records an Approve, vote closes 1-4.
  markVoted(s, 'p4', rng);
  assert.equal(s.stage, 'propose');
  assert.equal(s.rejectCount, 1);
});

t('markPlayed: a disconnected team member defaults to Success', () => {
  const s = mk(5);
  const team = proposeAndApprove(s);
  markPlayed(s, team[0], rng);
  assert.equal(s.missionPlays[team[0]], 'success');
  for (const id of team.slice(1)) playMission(s, s.players.find(p => p.id === id), 'success', rng);
  assert.equal(s.missions[0].result, 'success');
});

t('publicState hides roles, votes-in-progress and mission cards', () => {
  const s = mk(5);
  let pub = publicState(s);
  assert.ok(pub.players.every(p => p.role === null));
  proposeAndApprove(s);
  pub = publicState(s);
  assert.ok(pub.players.every(p => p.role === null));
  // A mission card played by one member is not visible publicly.
  const member = s.players.find(p => p.id === s.proposedTeam[0]);
  playMission(s, member, 'success', rng);
  pub = publicState(s);
  assert.equal(pub.missionPlaysCast, 1);
  assert.equal(pub.votesCast, 0);
  // No individual mission card is exposed in the public snapshot.
  assert.equal(pub.missions[0].fails, null);
});

t('privateState: spies see each other, Resistance sees no one', () => {
  const s = mk(5);
  const spy = spies(s)[0];
  const otherSpy = spies(s)[1];
  const privSpy = privateState(s, spy);
  assert.equal(privSpy.myRole, 'spy');
  assert.deepEqual(privSpy.fellowSpies, [otherSpy.id]);
  const r = res(s)[0];
  const privRes = privateState(s, r);
  assert.equal(privRes.myRole, 'resistance');
  assert.deepEqual(privRes.fellowSpies, []);
});

t('publicState reveals all roles at results', () => {
  const s = mk(5);
  for (let m = 0; m < 3; m++) { proposeAndApprove(s); playAll(s, 'success'); }
  assert.equal(s.phase, 'results');
  const pub = publicState(s);
  assert.ok(pub.players.every(p => p.role === 'resistance' || p.role === 'spy'));
  assert.equal(pub.players.filter(p => p.role === 'spy').length, 2);
});

t('feed records proposals, votes, missions and the win', () => {
  const s = mk(5);
  proposeAndApprove(s);
  assert.equal(s.feed[0].kind, 'vote-approved');
  playAll(s, 'success');
  assert.equal(s.feed[0].kind, 'mission-success');
  assert.equal(s.feed[0].fails, 0);
});

console.log(`\n== ${n} the-resistance logic tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
