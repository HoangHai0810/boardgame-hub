// Flip 7 bot tests.
// Run: ./client/node_modules/.bin/esbuild games/flip-7/logic.ts --bundle --format=esm --outfile=games/flip-7/logic.mjs
//      ./client/node_modules/.bin/esbuild games/flip-7/bots.ts --bundle --format=esm --outfile=games/flip-7/bots.mjs
//      node tests/flip-7.bots.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, nextRound, advance, needsStep, hit, stay,
  chooseTarget, shuffle,
} from '../games/flip-7/logic.mjs';
import { botChoose, botsOwingAction } from '../games/flip-7/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 20261218;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id, isBot = true) => ({
  id, name: id, isHost: id === 'p0', connected: true, isBot,
  numbers: [], modifiers: [], secondChance: false, status: 'active',
  deadCards: [], total: 0, roundScores: [], lastRoundScore: 0,
});
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
const rig = (s, { lines = [], turnId = 'p0', pending = null } = {}) => {
  s.phase = 'playing'; s.deck = []; s.discard = []; s.dealQueue = [];
  s.forced = null; s.deferred = null; s.resume = null; s.flip7By = null;
  s.players.forEach((p, i) => {
    const L = lines[i] ?? {};
    p.numbers = [...(L.numbers ?? [])];
    p.modifiers = [...(L.modifiers ?? [])];
    p.secondChance = !!L.secondChance;
    p.status = L.status ?? 'active';
    p.total = L.total ?? 0;
  });
  s.turnId = turnId; s.pending = pending; s.round = 1;
  return s;
};

t('bot hits when cardless (stay illegal) and with a tiny safe line', () => {
  const cardless = rig(mk(3), { lines: [{}, { numbers: [4] }, { numbers: [2] }] });
  assert.equal(botChoose(cardless, byId(cardless, 'p0'), rngSeed).kind, 'hit');
  const tiny = rig(mk(3), { lines: [{ numbers: [1] }, { numbers: [4] }, { numbers: [2] }] });
  assert.equal(botChoose(tiny, byId(tiny, 'p0'), rngSeed).kind, 'hit');
});

t('bot banks a fat, risky line and a winning total', () => {
  const fat = rig(mk(3), {
    lines: [{ numbers: [12, 11, 10] }, { numbers: [4] }, { numbers: [2] }],
  });
  let stays = 0;
  for (let i = 0; i < 20; i++) if (botChoose(fat, byId(fat, 'p0'), rngSeed).kind === 'stay') stays++;
  assert.ok(stays >= 15, `stays=${stays}/20`);
  const winning = rig(mk(3), {
    lines: [
      { numbers: [12, 8], total: 185 },
      { numbers: [4], total: 100 },
      { numbers: [2], total: 90 },
    ],
  });
  stays = 0;
  for (let i = 0; i < 20; i++) if (botChoose(winning, byId(winning, 'p0'), rngSeed).kind === 'stay') stays++;
  assert.ok(stays >= 15, `winning stays=${stays}/20`);
});

t('bot pushes for Flip 7 with six different numbers', () => {
  const s = rig(mk(3), {
    lines: [{ numbers: [0, 1, 2, 3, 4, 12] }, { numbers: [6] }, { numbers: [7] }],
  });
  let hits = 0;
  for (let i = 0; i < 20; i++) if (botChoose(s, byId(s, 'p0'), rngSeed).kind === 'hit') hits++;
  assert.ok(hits >= 12, `hits=${hits}/20`);
});

t('bot targeting: freeze the threat, flip three the bust risk, spare chance to last place', () => {
  const freeze = rig(mk(4), {
    lines: [{ numbers: [3] }, { numbers: [12, 11] }, { numbers: [2] }, { numbers: [5] }],
    pending: { action: 'freeze', chooserId: 'p0' },
  });
  assert.equal(botChoose(freeze, byId(freeze, 'p0'), rngSeed).targetId, 'p1');
  const flip = rig(mk(4), {
    lines: [{ numbers: [3] }, { numbers: [12, 11, 10] }, { numbers: [2] }, { numbers: [5] }],
    pending: { action: 'flipThree', chooserId: 'p0' },
  });
  assert.equal(botChoose(flip, byId(flip, 'p0'), rngSeed).targetId, 'p1');
  const spare = rig(mk(4), {
    lines: [
      { numbers: [3], secondChance: true, total: 100 },
      { numbers: [12], total: 150 },
      { numbers: [2], total: 20 },
      { numbers: [5], total: 80 },
    ],
    pending: { action: 'secondChance', chooserId: 'p0' },
  });
  assert.equal(botChoose(spare, byId(spare, 'p0'), rngSeed).targetId, 'p2');
});

t('permutation: shuffling deck order and discard never changes a bot choice', () => {
  const base = () => {
    const s = mk(5);
    startGame(s, rngSeed);
    let g = 0;
    while (needsStep(s) && g++ < 50) advance(s, rngSeed);
    return s;
  };
  for (let trial = 0; trial < 12; trial++) {
    const s = base();
    if (s.phase !== 'playing' || !s.turnId) continue;
    const bot = byId(s, s.turnId);
    let localSeed = 999;
    const rngA = () => { localSeed = (localSeed * 1664525 + 1013904223) >>> 0; return localSeed / 4294967296; };
    const choiceA = botChoose(s, bot, rngA);
    shuffle(s.deck, rngSeed);
    shuffle(s.discard, rngSeed);
    localSeed = 999;
    const choiceB = botChoose(s, bot, rngA);
    assert.deepEqual(choiceB, choiceA);
  }
});

t('botsOwingAction: only the deciding bot, never during automated flips', () => {
  const s = mk(4);
  startGame(s, rngSeed);
  assert.deepEqual(botsOwingAction(s), []); // still dealing
  let g = 0;
  while (needsStep(s) && g++ < 50) advance(s, rngSeed);
  if (s.phase === 'playing' && s.turnId) {
    assert.deepEqual(botsOwingAction(s).map(p => p.id), [s.turnId]);
  }
});

t('all-bot games finish to 200 at 3/5/8 seats with sane round counts', () => {
  for (const nP of [3, 5, 8]) {
    let totalRounds = 0, flip7s = 0, busts = 0;
    const games = 6;
    for (let game = 0; game < games; game++) {
      const s = mk(nP);
      startGame(s, rngSeed);
      let guard = 0;
      while (s.phase !== 'results' && guard++ < 30000) {
        if (s.phase === 'roundEnd') { nextRound(s); continue; }
        if (needsStep(s)) { advance(s, rngSeed); continue; }
        const bot = byId(s, s.turnId);
        assert.ok(bot, 'a decision is always owed to someone');
        const act = botChoose(s, bot, rngSeed);
        if (act.kind === 'target') assert.ok(chooseTarget(s, bot, act.targetId));
        else if (act.kind === 'stay') assert.ok(stay(s, bot));
        else assert.ok(hit(s, bot, rngSeed));
      }
      assert.equal(s.phase, 'results', `${nP}p game ${game} guard=${guard}`);
      totalRounds += s.round;
      flip7s += s.events.filter(e => e.kind === 'flip7').length;
      busts += s.events.filter(e => e.kind === 'bust').length;
      const winner = byId(s, s.winnerIds[0]);
      assert.ok(winner.total >= 200);
    }
    console.log(`  ${nP}p: avg rounds ${(totalRounds / games).toFixed(1)}, flip7s ${flip7s}, busts ${busts} over ${games} games`);
    assert.ok(totalRounds / games >= 3 && totalRounds / games <= 25);
  }
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
