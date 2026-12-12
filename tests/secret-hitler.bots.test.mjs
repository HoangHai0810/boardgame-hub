// Secret Hitler bot tests.
// Run: ./client/node_modules/.bin/esbuild games/secret-hitler/logic.ts --bundle --format=esm --outfile=games/secret-hitler/logic.mjs
//      ./client/node_modules/.bin/esbuild games/secret-hitler/bots.ts --bundle --format=esm --outfile=games/secret-hitler/bots.mjs
//      node tests/secret-hitler.bots.test.mjs   (delete games/secret-hitler/logic.mjs + bots.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, nominate, vote, presidentDiscard, chancellorDiscard,
  requestVeto, answerVeto, usePower, publicState, privateState, addBot,
} from '../games/secret-hitler/logic.mjs';
import {
  botNominate, botVote, botPresidentDiscard, botChancellorDiscard,
  botRequestVeto, botAnswerVeto, botPowerTarget,
} from '../games/secret-hitler/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 424242;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, role: null, alive: true });
const mkBots = (count) => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 1; i < count; i++) addBot(s, rng);
  startGame(s, rng);
  return s;
};
const bots = (s) => s.players.filter(p => p.isBot || p.id === 'p0');

/** Drive one bot-only game to completion. Every bot action goes
 *  through the validated logic functions, so a success here means no
 *  illegal move was ever made. Returns the winner. */
function playBotGame(count) {
  const s = mkBots(count);
  let steps = 0;
  while (s.phase === 'playing') {
    if (++steps > 600) throw new Error(`game did not terminate (count=${count}, stage=${s.stage})`);
    const actor = (id) => s.players.find(p => p.id === id);
    if (s.stage === 'nominate') {
      const b = actor(s.presidentId);
      const pick = botNominate(s, b, privateState(s, b), rng);
      assert.ok(pick, 'bot nominates someone');
      assert.ok(nominate(s, b, pick), `bot nomination legal (${b.id} → ${pick})`);
    } else if (s.stage === 'vote') {
      for (const b of bots(s)) {
        if (!b.alive || s.votes[b.id]) continue;
        const choice = botVote(s, b, privateState(s, b), rng);
        assert.ok(choice === 'ja' || choice === 'nein', 'bot votes ja/nein');
        assert.ok(vote(s, b, choice), 'bot vote legal');
        if (s.stage !== 'vote') break;
      }
    } else if (s.stage === 'presidentDiscard') {
      const b = actor(s.presidentId);
      const idx = botPresidentDiscard(s, b, privateState(s, b), rng);
      assert.ok(idx >= 0 && idx < 3, 'discard index in range');
      assert.ok(presidentDiscard(s, b, idx), 'bot president discard legal');
    } else if (s.stage === 'chancellorDiscard') {
      const b = actor(s.chancellorId);
      const priv = privateState(s, b);
      if (botRequestVeto(s, b, priv, rng)) {
        assert.ok(requestVeto(s, b), 'bot veto ask legal');
      } else {
        const idx = botChancellorDiscard(s, b, priv, rng);
        assert.ok(idx >= 0 && idx < 2, 'chancellor discard index in range');
        assert.ok(chancellorDiscard(s, b, idx), 'bot chancellor discard legal');
      }
    } else if (s.stage === 'veto') {
      const b = actor(s.presidentId);
      const agree = botAnswerVeto(s, b, privateState(s, b), rng);
      assert.ok(answerVeto(s, b, agree), 'bot veto answer legal');
    } else if (s.stage === 'power') {
      const b = actor(s.presidentId);
      const target = botPowerTarget(s, b, privateState(s, b), s.pendingPower, rng);
      assert.ok(usePower(s, b, s.pendingPower, target ?? undefined, rng), `bot power legal (${s.pendingPower} → ${target})`);
    } else {
      throw new Error(`unknown stage ${s.stage}`);
    }
  }
  assert.ok(s.winner === 'liberal' || s.winner === 'fascist', 'game ends with a winner');
  return s;
}

t('bot-only games terminate: 200 games across 5–10 seats', () => {
  const wins = { liberal: 0, fascist: 0 };
  const reasons = {};
  for (let i = 0; i < 200; i++) {
    const count = 5 + (i % 6);
    const s = playBotGame(count);
    wins[s.winner]++;
    reasons[s.winReason] = (reasons[s.winReason] ?? 0) + 1;
  }
  console.log(`   bot games: liberal ${wins.liberal}, fascist ${wins.fascist}; reasons:`, JSON.stringify(reasons));
  assert.ok(wins.liberal >= 10, 'liberals win a sane share');
  assert.ok(wins.fascist >= 10, 'fascists win a sane share');
  assert.ok(reasons['hitler-chancellor'] >= 1, 'fascists sometimes win by electing Hitler');
  assert.ok(reasons['hitler-executed'] >= 1 || reasons['liberal-policies'] >= 1, 'liberals win by policies or execution');
});

t('bot decisions are honest: same public record + same own knowledge → same choice', () => {
  // Two states that look IDENTICAL to bot p0 (same public record, same
  // own role, same own investigations) but differ in OTHER players'
  // hidden roles. A bot that peeked at hidden state would decide
  // differently; an honest bot decides the same.
  const build = (roles) => {
    const s = createGame('ABCDE');
    for (let i = 0; i < 5; i++) s.players.push(mkPlayer('p' + i));
    startGame(s, () => 0);
    s.players.forEach((p, i) => { p.role = roles[i]; });
    return s;
  };
  const a = build(['liberal', 'liberal', 'fascist', 'hitler', 'liberal']);
  const b = build(['liberal', 'fascist', 'liberal', 'hitler', 'liberal']);
  // p0 is a liberal president in both; p1/p2 swap roles (hidden from p0).
  a.presidentId = 'p0'; b.presidentId = 'p0';
  a.stage = 'nominate'; b.stage = 'nominate';
  const rngFixed = () => 0.5;
  assert.equal(
    botNominate(a, a.players[0], privateState(a, a.players[0]), rngFixed),
    botNominate(b, b.players[0], privateState(b, b.players[0]), rngFixed),
    'nomination ignores other players’ hidden roles',
  );
  a.stage = 'vote'; b.stage = 'vote';
  a.candidateId = 'p1'; b.candidateId = 'p1';
  assert.equal(
    botVote(a, a.players[0], privateState(a, a.players[0]), rngFixed),
    botVote(b, b.players[0], privateState(b, b.players[0]), rngFixed),
    'ballot ignores other players’ hidden roles',
  );
});

t('bot power targets are legal (investigate/special/execute/peek)', () => {
  const s = mkBots(7);
  const b = s.players.find(p => p.role === 'fascist') ?? s.players[0];
  s.stage = 'power';
  s.presidentId = b.id;
  s.pendingPower = 'investigate';
  const inv = botPowerTarget(s, b, privateState(s, b), 'investigate', () => 0.5);
  assert.ok(inv && inv !== b.id && !s.investigated.includes(inv), 'investigate target is a fresh living player');
  s.pendingPower = 'special';
  const spec = botPowerTarget(s, b, privateState(s, b), 'special', () => 0.5);
  assert.ok(spec && spec !== b.id, 'special target is another living player');
  s.pendingPower = 'execute';
  const exe = botPowerTarget(s, b, privateState(s, b), 'execute', () => 0.5);
  assert.ok(exe && exe !== b.id, 'execution target is another living player');
  s.pendingPower = 'peek';
  assert.equal(botPowerTarget(s, b, privateState(s, b), 'peek', () => 0.5), null, 'peek has no target');
});

t('bot discards follow their team: liberals drop Fascist, fascists drop Liberal', () => {
  const s = mkBots(5);
  const lib = s.players.find(p => p.role === 'liberal');
  const fas = s.players.find(p => p.role === 'fascist');
  // President hand FFL: liberal discards the F (index 0 or 1), fascist discards the L (index 2).
  const privFor = (bot, hand) => ({ ...privateState(s, bot), presidentHand: hand });
  assert.ok([0, 1].includes(botPresidentDiscard(s, lib, privFor(lib, ['fascist', 'fascist', 'liberal']), () => 0.5)));
  assert.equal(botPresidentDiscard(s, fas, privFor(fas, ['fascist', 'fascist', 'liberal']), () => 0.5), 2);
  // Chancellor hand FL: liberal enacts L (discard index 0), fascist enacts F (discard index 1).
  const privChanc = (bot, hand) => ({ ...privateState(s, bot), chancellorHand: hand });
  assert.equal(botChancellorDiscard(s, lib, privChanc(lib, ['fascist', 'liberal']), () => 0.5), 0);
  assert.equal(botChancellorDiscard(s, fas, privChanc(fas, ['fascist', 'liberal']), () => 0.5), 1);
});

t('fascist bots nominate Hitler once 3 Fascist Policies are down', () => {
  const s = mkBots(5);
  const fas = s.players.find(p => p.role === 'fascist');
  const h = s.players.find(p => p.role === 'hitler');
  s.presidentId = fas.id;
  s.stage = 'nominate';
  s.fascistEnacted = 3;
  s.lastPresidentId = null; s.lastChancellorId = null;
  assert.equal(botNominate(s, fas, privateState(s, fas), () => 0.5), h.id, 'fascist nominates Hitler at F=3');
  s.fascistEnacted = 2;
  assert.notEqual(botNominate(s, fas, privateState(s, fas), () => 0.5), h.id, 'no Hitler nomination before F=3');
});

console.log(`\n${n} tests, ${process.exitCode ? 'FAILURES' : 'all passed'}`);
