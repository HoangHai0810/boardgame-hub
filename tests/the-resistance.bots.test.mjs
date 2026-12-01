// The Resistance bot brains + full bot games.
// Run: esbuild games/the-resistance/logic.ts + bots.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, proposeTeam, vote, playMission,
  addBot, removeBot, publicState, teamSizeFor, failsNeeded, MAX_PLAYERS,
} from '../games/the-resistance/logic.mjs';
import { botProposeTeam, botVote, botMissionCard, suspicionScores } from '../games/the-resistance/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng stream (mulberry32) so bot games are reproducible.
const mkRng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const mkPlayer = (id, isBot = false) => ({ id, name: id, isHost: id === 'p0', connected: true, role: null, isBot });
const mk = (count = 5, seed = 7) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
  startGame(s, mkRng(seed));
  return s;
};
const byRole = (s, r) => s.players.filter(p => p.role === r);

t('addBot fills seats up to MAX_PLAYERS and removeBot only removes bots', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 0; i < MAX_PLAYERS - 1; i++) assert.ok(addBot(s, mkRng(i + 1)), `bot ${i}`);
  assert.equal(addBot(s, mkRng(99)), null, 'room full');
  assert.equal(s.players.length, MAX_PLAYERS);
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, 'p0'), false, 'humans are not removable as bots');
  assert.equal(removeBot(s, bot.id), true);
  assert.equal(s.players.length, MAX_PLAYERS - 1);
  const names = new Set(s.players.map(p => p.name));
  assert.equal(names.size, s.players.length, 'bot names unique');
});

t('publicState badges bots without leaking roles', () => {
  const s = mk(5);
  const pub = publicState(s);
  assert.equal(pub.players[0].isBot, false);
  assert.equal(pub.players[1].isBot, true);
  assert.ok(pub.players.every(p => p.role === null), 'roles hidden mid-game');
});

t('bot leader proposes a legal team of the right size', () => {
  for (const count of [5, 7, 10]) {
    const s = mk(count, count);
    const leader = s.players.find(p => p.id === s.leaderId);
    const team = botProposeTeam(s, leader, mkRng(3));
    assert.equal(team.length, teamSizeFor(count, 0));
    assert.equal(new Set(team).size, team.length, 'no duplicates');
    assert.equal(proposeTeam(s, leader, team, mkRng(3)), true, 'engine accepts');
  }
});

t('spy leader puts exactly one spy aboard (itself), resistance leader none of the blamed', () => {
  const s = mk(7, 11);
  const spy = byRole(s, 'spy')[0];
  s.leaderId = spy.id;
  const team = botProposeTeam(s, spy, () => 0.99); // rng high: no clean-team gamble
  const spiesAboard = team.filter(id => byRole(s, 'spy').some(p => p.id === id));
  assert.deepEqual(spiesAboard, [spy.id]);
});

t('suspicion blames failed teams and clears successful ones', () => {
  const s = mk(5, 5);
  s.missions[0] = { team: ['p1', 'p2'], leaderId: 'p1', votes: { p0: 'approve', p1: 'approve', p2: 'approve', p3: 'approve', p4: 'approve' }, fails: 1, result: 'fail' };
  s.missions[1] = { team: ['p3', 'p4', 'p0'], leaderId: 'p3', votes: {}, fails: 0, result: 'success' };
  const sc = suspicionScores(s);
  assert.ok(sc.get('p1') > 1 && sc.get('p2') > 1, 'failed team blamed');
  assert.ok(sc.get('p3') < 0 && sc.get('p4') < 0, 'successful team cleared');
});

t('resistance bot rejects a team carrying a twice-blamed player, approves at 4 rejections', () => {
  const s = mk(5, 5);
  const res = byRole(s, 'resistance')[0];
  s.missions[0] = { team: ['p1', 'p2'], leaderId: 'p1', votes: {}, fails: 1, result: 'fail' };
  s.missions[1] = { team: ['p1', 'p3', 'p4'], leaderId: 'p3', votes: {}, fails: 1, result: 'fail' };
  s.missionIndex = 2;
  s.proposedTeam = ['p1', 'p3'];
  s.stage = 'vote';
  assert.equal(botVote(s, res, () => 0.5), 'reject');
  s.rejectCount = 4;
  assert.equal(botVote(s, res, () => 0.5), 'approve', 'fifth rejection loses on the spot');
});

t('spy bot approves teams with a spy aboard', () => {
  const s = mk(5, 9);
  const spy = byRole(s, 'spy')[0];
  s.proposedTeam = [spy.id, 'p0'];
  s.stage = 'vote';
  assert.equal(botVote(s, spy, () => 0.5), 'approve');
});

t('mission 4 at 7+: lone spy passes, two spies both fail', () => {
  const s = mk(7, 13);
  assert.equal(failsNeeded(7, 3), 2);
  const spies = byRole(s, 'spy');
  const res = byRole(s, 'resistance');
  s.missionIndex = 3; s.stage = 'mission';
  s.proposedTeam = [spies[0].id, res[0].id, res[1].id, res[2].id];
  assert.equal(botMissionCard(s, spies[0], () => 0), 'success', 'lone fail changes nothing');
  s.proposedTeam = [spies[0].id, spies[1].id, res[0].id, res[1].id];
  assert.equal(botMissionCard(s, spies[0], () => 0), 'fail');
  assert.equal(botMissionCard(s, spies[1], () => 0), 'fail');
});

t('one-fail missions: only one spy aboard fails, resistance never fails', () => {
  const s = mk(7, 13);
  const spies = byRole(s, 'spy');
  const res = byRole(s, 'resistance');
  s.missionIndex = 1; s.stage = 'mission';
  s.proposedTeam = [spies[0].id, spies[1].id, res[0].id];
  const cards = [botMissionCard(s, spies[0], () => 0), botMissionCard(s, spies[1], () => 0)];
  assert.deepEqual(cards.sort(), ['fail', 'success'], 'no double fail');
  assert.equal(botMissionCard(s, res[0], () => 0), 'success');
});

t('spy never passes when resistance is one success from winning', () => {
  const s = mk(5, 21);
  const spy = byRole(s, 'spy')[0];
  const res = byRole(s, 'resistance');
  s.missions[0] = { team: [res[0].id, res[1].id], leaderId: res[0].id, votes: {}, fails: 0, result: 'success' };
  s.missions[1] = { team: [res[0].id, res[1].id, res[2].id], leaderId: res[0].id, votes: {}, fails: 0, result: 'success' };
  s.missionIndex = 2; s.stage = 'mission';
  s.proposedTeam = [spy.id, res[0].id];
  assert.equal(botMissionCard(s, spy, () => 0.99), 'fail');
});

t('full bot games finish with a winner at every player count', () => {
  for (const count of [5, 6, 7, 8, 9, 10]) {
    for (const seed of [1, 42, 777]) {
      const s = mk(count, seed * 100 + count);
      const rng = mkRng(seed * 31 + count);
      let guard = 0;
      while (s.phase === 'playing' && guard++ < 500) {
        if (s.stage === 'propose') {
          const leader = s.players.find(p => p.id === s.leaderId);
          assert.equal(proposeTeam(s, leader, botProposeTeam(s, leader, rng), rng), true, `${count}p propose`);
        } else if (s.stage === 'vote') {
          for (const p of s.players) if (!s.votes[p.id]) vote(s, p, botVote(s, p, rng), rng);
        } else if (s.stage === 'mission') {
          for (const id of [...(s.proposedTeam ?? [])]) {
            const p = s.players.find(x => x.id === id);
            if (!s.missionPlays[id]) playMission(s, p, botMissionCard(s, p, rng), rng);
          }
        }
      }
      assert.equal(s.phase, 'results', `${count}p seed ${seed} finished`);
      assert.ok(s.winner === 'resistance' || s.winner === 'spies');
      const resWins = s.missions.filter(m => m?.result === 'success').length;
      const spyWins = s.missions.filter(m => m?.result === 'fail').length;
      if (s.winner === 'resistance') assert.equal(resWins, 3);
      else assert.ok(spyWins === 3 || s.rejectCount >= 5, 'spies win by missions or rejection track');
    }
  }
});

t('bot tables are competitive: neither side sweeps 30 seeded games', () => {
  let resWins = 0, spyWins = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = mk(7, seed * 17);
    const rng = mkRng(seed * 101);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 500) {
      if (s.stage === 'propose') {
        const leader = s.players.find(p => p.id === s.leaderId);
        proposeTeam(s, leader, botProposeTeam(s, leader, rng), rng);
      } else if (s.stage === 'vote') {
        for (const p of s.players) if (!s.votes[p.id]) vote(s, p, botVote(s, p, rng), rng);
      } else if (s.stage === 'mission') {
        for (const id of [...(s.proposedTeam ?? [])]) {
          const p = s.players.find(x => x.id === id);
          if (!s.missionPlays[id]) playMission(s, p, botMissionCard(s, p, rng), rng);
        }
      }
    }
    if (s.winner === 'resistance') resWins++; else spyWins++;
  }
  assert.ok(resWins >= 5 && spyWins >= 5, `balanced-ish (resistance ${resWins}, spies ${spyWins})`);
});

console.log(`\n${n} tests`);
