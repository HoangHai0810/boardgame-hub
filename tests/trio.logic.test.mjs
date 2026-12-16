// Trio engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/trio/logic.ts --bundle --format=esm --outfile=games/trio/logic.mjs
//      node tests/trio.logic.test.mjs   (delete games/trio/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, buildDeck, handFor, middleFor, connectedFor, areConnected,
  hasWon, reveal, advancePause, autoStep, autoForDisconnected, defaultReveal,
  legalReveals, startError, publicState, privateState, addBot, removeBot,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../games/trio/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
let seed = 20261216;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], trios: [] });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
/** Rig a playing state with exact hands/middle/turn. */
const rig = (s, hands, middle, turnId = 'p0', mode = 'simple') => {
  s.phase = 'playing'; s.stage = 'reveal'; s.config.mode = mode;
  s.players.forEach((p, i) => { p.hand = [...(hands[i] ?? [])].sort((a, b) => a - b); p.trios = []; });
  s.middle = [...middle];
  s.revealed = []; s.pauseKind = null; s.winnerIds = []; s.trioLog = [];
  s.turnId = turnId; s.turnNo = 1;
  return s;
};

t('deck: 36 cards, three copies each of 1-12', () => {
  const d = buildDeck();
  assert.equal(d.length, 36);
  for (let v = 1; v <= 12; v++) assert.equal(d.filter(x => x === v).length, 3, `value ${v}`);
});
t('setup table: hand/middle 9/9, 7/8, 6/6, 5/6 — all 36 cards used', () => {
  assert.deepEqual([3, 4, 5, 6].map(handFor), [9, 7, 6, 5]);
  assert.deepEqual([3, 4, 5, 6].map(middleFor), [9, 8, 6, 6]);
  for (const nP of [3, 4, 5, 6]) assert.equal(nP * handFor(nP) + middleFor(nP), 36);
});
t('connected numbers: sum or difference 7, printed pairs', () => {
  assert.deepEqual(connectedFor(1), [6, 8]);
  assert.deepEqual(connectedFor(2), [5, 9]);
  assert.deepEqual(connectedFor(3), [4, 10]);
  assert.deepEqual(connectedFor(4), [3, 11]);
  assert.deepEqual(connectedFor(5), [2, 12]);
  assert.deepEqual(connectedFor(6), [1]);
  assert.deepEqual(connectedFor(7), []);
  assert.deepEqual(connectedFor(12), [5]);
  assert.ok(areConnected(4, 11) && areConnected(2, 5) && !areConnected(2, 6) && !areConnected(7, 7));
});
t('hasWon: simple 3 trios / 7s; spicy 2 connected / 7s', () => {
  assert.ok(!hasWon([1, 2], 'simple'));
  assert.ok(hasWon([1, 2, 3], 'simple'));
  assert.ok(hasWon([7], 'simple') && hasWon([7], 'spicy'));
  assert.ok(!hasWon([1, 2, 3], 'spicy')); // 1-2,1-3,2-3 none connected... 3+4=7 not present
  assert.ok(hasWon([2, 9], 'spicy'));
  assert.ok(hasWon([3, 4], 'spicy'));
  assert.ok(!hasWon([6, 12], 'spicy'));
});
t('startError: fewer than 3 players cannot start', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(MIN_PLAYERS, 3); assert.equal(MAX_PLAYERS, 6);
});
t('start: hands sorted, sizes per table, middle filled, one turn player', () => {
  for (const nP of [3, 4, 5, 6]) {
    const s = mk(nP); startGame(s, rngSeed);
    for (const p of s.players) {
      assert.equal(p.hand.length, handFor(nP));
      assert.deepEqual(p.hand, [...p.hand].sort((a, b) => a - b));
    }
    assert.equal(s.middle.length, middleFor(nP));
    assert.ok(s.players.some(p => p.id === s.turnId));
    const all = [...s.players.flatMap(p => p.hand), ...s.middle];
    assert.equal(all.length, 36);
    for (let v = 1; v <= 12; v++) assert.equal(all.filter(x => x === v).length, 3);
  }
});
t('reveal: lowest/highest of any hand incl. own, and middle cards', () => {
  const s = rig(mk(3), [[2, 5, 9], [3, 5, 8], [1, 4, 12]], [5, 6, 7]);
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'low' })); // 3
  assert.equal(s.revealed[0].value, 3);
  assert.deepEqual(byId(s, 'p1').hand, [5, 8]);
  // mismatch next: own highest is 9
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p0', end: 'high' }));
  assert.equal(s.stage, 'pause'); assert.equal(s.pauseKind, 'mismatch');
  assert.ok(advancePause(s));
  assert.deepEqual(byId(s, 'p1').hand, [3, 5, 8]); // returned + re-sorted
  assert.deepEqual(byId(s, 'p0').hand, [2, 5, 9]);
  assert.equal(s.turnId, 'p1'); // turn passes clockwise
  assert.equal(s.revealed.length, 0);
});
t('reveal: illegal sources rejected (empty hand, taken middle, wrong player, pause)', () => {
  const s = rig(mk(3), [[2, 5], [], [1, 4]], [null, 6]);
  assert.ok(!reveal(s, byId(s, 'p1'), { kind: 'middle', index: 1 })); // not p1's turn
  assert.ok(!reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'low' })); // empty hand
  assert.ok(!reveal(s, byId(s, 'p0'), { kind: 'middle', index: 0 })); // taken slot
  assert.ok(!reveal(s, byId(s, 'p0'), { kind: 'middle', index: 9 })); // out of range
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'middle', index: 1 })); // 6
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p2', end: 'high' })); // 4 mismatch
  assert.equal(s.stage, 'pause');
  assert.ok(!reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' })); // paused
  assert.ok(advancePause(s));
  assert.deepEqual(s.middle, [null, 6]); // middle card back in its slot
});
t('same action repeats: ask same player for new highest, trio from one hand', () => {
  const s = rig(mk(3), [[1, 2], [3, 8, 8, 8], [4, 5]], [6]);
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'high' })); // 8
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'high' })); // 8 again
  assert.equal(s.stage, 'reveal');
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'high' })); // third 8
  assert.equal(s.pauseKind, 'trio');
  assert.deepEqual(byId(s, 'p0').trios, [8]);
  assert.deepEqual(byId(s, 'p1').hand, [3]);
  assert.ok(advancePause(s));
  assert.equal(s.turnId, 'p1'); // trio does NOT grant another turn
  assert.equal(s.phase, 'playing');
});
t('trio of 7s wins immediately in both modes', () => {
  for (const mode of ['simple', 'spicy']) {
    const s = rig(mk(3), [[7], [2, 7], [3, 4]], [7], 'p0', mode);
    reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' });
    reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'high' });
    reveal(s, byId(s, 'p0'), { kind: 'middle', index: 0 });
    assert.deepEqual(s.winnerIds, ['p0']);
    assert.ok(advancePause(s));
    assert.equal(s.phase, 'results');
  }
});
t('simple: third trio wins; spicy: second connected trio wins, unconnected does not', () => {
  const s = rig(mk(3), [[1], [2], [3]], [1, 1]);
  byId(s, 'p0').trios = [4, 9];
  reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' });
  reveal(s, byId(s, 'p0'), { kind: 'middle', index: 0 });
  reveal(s, byId(s, 'p0'), { kind: 'middle', index: 1 });
  assert.deepEqual(s.winnerIds, ['p0']);

  const sp = rig(mk(3), [[9], [2], [3]], [9, 9], 'p0', 'spicy');
  byId(sp, 'p0').trios = [2]; // 2-9 connected
  reveal(sp, byId(sp, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' });
  reveal(sp, byId(sp, 'p0'), { kind: 'middle', index: 0 });
  reveal(sp, byId(sp, 'p0'), { kind: 'middle', index: 1 });
  assert.deepEqual(sp.winnerIds, ['p0']);

  const sp2 = rig(mk(3), [[9], [2], [3]], [9, 9], 'p0', 'spicy');
  byId(sp2, 'p0').trios = [6]; // 6-9 not connected
  reveal(sp2, byId(sp2, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' });
  reveal(sp2, byId(sp2, 'p0'), { kind: 'middle', index: 0 });
  reveal(sp2, byId(sp2, 'p0'), { kind: 'middle', index: 1 });
  assert.deepEqual(sp2.winnerIds, []);
  assert.ok(advancePause(sp2));
  assert.equal(sp2.phase, 'playing');
});
t('empty-handed player still plays from middle and other hands', () => {
  const s = rig(mk(3), [[], [5, 5], [3]], [5]);
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'middle', index: 0 }));
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'low' }));
  assert.ok(reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p1', end: 'low' }));
  assert.deepEqual(byId(s, 'p0').trios, [5]);
});
t('legalReveals: both ends per non-empty hand + present middle slots', () => {
  const s = rig(mk(3), [[2], [], [3, 4]], [null, 6, 7]);
  const legal = legalReveals(s);
  assert.equal(legal.length, 2 + 2 + 2);
  assert.ok(!legal.some(r => r.kind === 'hand' && r.playerId === 'p1'));
  assert.ok(!legal.some(r => r.kind === 'middle' && r.index === 0));
});
t('autoStep: pause advances; reveal auto-reveals own lowest (visible action)', () => {
  const s = rig(mk(3), [[2, 9], [3], [4]], [6]);
  autoStep(s);
  assert.equal(s.revealed.length, 1);
  assert.equal(s.revealed[0].value, 2);
  autoStep(s); // own lowest now 9 -> mismatch pause
  assert.equal(s.pauseKind, 'mismatch');
  autoStep(s); // advance
  assert.equal(s.turnId, 'p1');
  assert.deepEqual(byId(s, 'p0').hand, [2, 9]);
});
t('defaultReveal fallbacks: middle, then next player; disconnected auto-reveal', () => {
  const s = rig(mk(3), [[], [3], [4]], [null, 6]);
  assert.deepEqual(defaultReveal(s, byId(s, 'p0')), { kind: 'middle', index: 1 });
  s.middle = [null, null];
  assert.deepEqual(defaultReveal(s, byId(s, 'p0')), { kind: 'hand', playerId: 'p1', end: 'low' });
  byId(s, 'p0').connected = false;
  assert.ok(autoForDisconnected(s, byId(s, 'p0')));
  assert.equal(s.revealed[0].value, 3);
  assert.ok(!autoForDisconnected(s, byId(s, 'p1'))); // connected / not turn
});
t('publicState leaks no hands or middle values; privateState is own hand only', () => {
  const s = mk(4); startGame(s, rngSeed);
  reveal(s, byId(s, s.turnId), { kind: 'middle', index: 0 });
  const pub = publicState(s);
  const json = JSON.stringify(pub);
  for (const p of s.players) {
    assert.ok(!('hand' in pub.players.find(x => x.id === p.id)));
  }
  assert.ok(pub.middlePresent.every(x => typeof x === 'boolean'));
  assert.ok(!json.includes('"middle":'));
  // lastAction must not retain a returned card's value
  const s2 = rig(mk(3), [[2], [3], [4]], [6]);
  reveal(s2, byId(s2, 'p0'), { kind: 'hand', playerId: 'p0', end: 'low' });
  reveal(s2, byId(s2, 'p0'), { kind: 'hand', playerId: 'p1', end: 'low' }); // mismatch
  advancePause(s2);
  assert.equal(publicState(s2).lastAction.value, undefined);
  assert.deepEqual(privateState(s, s.players[0]).hand, s.players[0].hand);
});
t('bots add/remove within player cap', () => {
  const s = mk(1);
  for (let i = 0; i < 5; i++) assert.ok(addBot(s, rngSeed));
  assert.equal(s.players.length, 6);
  assert.equal(addBot(s, rngSeed), null);
  const bot = s.players.find(p => p.isBot);
  assert.ok(removeBot(s, bot.id));
  assert.ok(!removeBot(s, 'p0'));
});
t('full random games terminate with a legal winner (simple + spicy, 3-6p)', () => {
  for (const mode of ['simple', 'spicy']) {
    for (const nP of [3, 4, 5, 6]) {
      for (let g = 0; g < 25; g++) {
        const s = mk(nP); s.config.mode = mode; s.config.turnSeconds = 0;
        startGame(s, rngSeed);
        let guard = 0;
        while (s.phase === 'playing' && guard++ < 20000) {
          if (s.stage === 'pause') { advancePause(s); continue; }
          const legal = legalReveals(s);
          assert.ok(legal.length > 0, 'a legal reveal always exists');
          const src = legal[Math.floor(rngSeed() * legal.length)];
          assert.ok(reveal(s, byId(s, s.turnId), src));
          // card conservation: hands + middle + revealed + trios = 36
          const total = s.players.reduce((a, p) => a + p.hand.length + p.trios.length * 3, 0)
            + s.middle.filter(v => v !== null).length
            + (s.pauseKind === 'trio' ? 0 : s.revealed.length);
          assert.equal(total, 36);
        }
        assert.equal(s.phase, 'results', `${mode} ${nP}p game ${g} finished`);
        assert.equal(s.winnerIds.length, 1);
        assert.ok(hasWon(byId(s, s.winnerIds[0]).trios, mode));
      }
    }
  }
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
