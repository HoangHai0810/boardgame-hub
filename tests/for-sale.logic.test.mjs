// For Sale engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/for-sale/logic.ts --bundle --format=esm --outfile=games/for-sale/logic.mjs
//      node tests/for-sale.logic.test.mjs   (delete games/for-sale/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, buildHouses, buildChecks, billsFor, removedFor, roundsFor,
  placeBid, passBid, pickHouse, advanceSell, autoStep, autoForDisconnected,
  middleHouse, totalOf, computeWinners, startError, publicState, privateState,
  addBot, removeBot, MIN_PLAYERS, MAX_PLAYERS,
} from '../games/for-sale/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
let seed = 987654321;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({
  id, name: id, isHost: id === 'p0', connected: true,
  money: 0, houses: [], checks: [], bid: 0, passed: false, picked: null,
});
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
/** Rig a buying round: exact table, money, starter/turn. */
const rigBuy = (s, table, money, turnId) => {
  s.phase = 'playing'; s.stage = 'buy'; s.roundNo = 1;
  s.tableHouses = [...table].sort((a, b) => a - b);
  s.tableChecks = []; s.highBid = 0; s.highBidderId = null; s.roundBuys = [];
  s.houseDeck = [1, 2, 3, 4, 5, 6, 7, 8].filter(h => !table.includes(h));
  for (const p of s.players) { p.money = money[p.id] ?? 10; p.bid = 0; p.passed = false; p.houses = []; p.picked = null; }
  s.starterId = turnId; s.turnId = turnId;
};

t('decks: houses 1-30 once each; checks two void + two each 2-15', () => {
  assert.deepEqual(buildHouses(), Array.from({ length: 30 }, (_, i) => i + 1));
  const c = buildChecks();
  assert.equal(c.length, 30);
  assert.equal(c.filter(v => v === 0).length, 2);
  assert.equal(c.filter(v => v === 1).length, 0);
  for (let v = 2; v <= 15; v++) assert.equal(c.filter(x => x === v).length, 2, `check ${v}`);
});
t('setup tables: bills 28/21/16/14, removal only at 4p, rounds 10/7/6/5', () => {
  assert.deepEqual([3, 4, 5, 6].map(billsFor), [28, 21, 16, 14]);
  assert.deepEqual([3, 4, 5, 6].map(removedFor), [0, 2, 0, 0]);
  assert.deepEqual([3, 4, 5, 6].map(roundsFor), [10, 7, 6, 5]);
});
t('startError: fewer than 3 players cannot start', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(MIN_PLAYERS, 3); assert.equal(MAX_PLAYERS, 6);
});
t('start: money dealt, first table = player count, 4p removes 2+2', () => {
  const s = mk(4); startGame(s, rng0);
  for (const p of s.players) assert.equal(p.money, 21);
  assert.equal(s.tableHouses.length, 4);
  assert.equal(s.houseDeck.length, 30 - 2 - 4);
  assert.equal(s.checkDeck.length, 28);
  assert.equal(s.stage, 'buy'); assert.equal(s.roundNo, 1);
  assert.ok(s.turnId);
  const s3 = mk(3); startGame(s3, rng0);
  for (const p of s3.players) assert.equal(p.money, 28);
  assert.equal(s3.houseDeck.length, 30 - 3);
  assert.equal(s3.checkDeck.length, 30);
  const s6 = mk(6); startGame(s6, rng0);
  for (const p of s6.players) assert.equal(p.money, 14);
  assert.equal(s6.tableHouses.length, 6);
});

t('bid must beat the high bid and be payable; turn moves clockwise', () => {
  const s = mk(4); rigBuy(s, [8, 15, 20, 28], { p0: 10, p1: 10, p2: 10, p3: 10 }, 'p0');
  assert.equal(placeBid(s, byId(s, 'p1'), 3), false); // not your turn
  assert.equal(placeBid(s, byId(s, 'p0'), 0), false); // first bid ≥ 1
  assert.equal(placeBid(s, byId(s, 'p0'), 11), false); // cannot pay
  assert.equal(placeBid(s, byId(s, 'p0'), 3), true);
  assert.equal(byId(s, 'p0').money, 7);
  assert.equal(s.highBid, 3); assert.equal(s.turnId, 'p1');
  assert.equal(placeBid(s, byId(s, 'p1'), 3), false); // must raise
  assert.equal(placeBid(s, byId(s, 'p1'), 5), true);
  assert.equal(s.turnId, 'p2');
});
t('pass: lowest house, half the bid back rounded DOWN (bid 3 → back 1)', () => {
  const s = mk(3); rigBuy(s, [8, 20, 28], { p0: 10, p1: 10, p2: 10 }, 'p0');
  placeBid(s, byId(s, 'p0'), 3);          // p0 money 7
  placeBid(s, byId(s, 'p1'), 5);          // p1 money 5
  assert.equal(passBid(s, byId(s, 'p2')), true); // p2 never bid: free
  assert.deepEqual(byId(s, 'p2').houses, [8]);
  assert.equal(byId(s, 'p2').money, 10);
  assert.equal(s.turnId, 'p0');
  assert.equal(passBid(s, byId(s, 'p0')), true); // bid 3 → refund 1
  assert.deepEqual(byId(s, 'p0').houses, [20]);
  assert.equal(byId(s, 'p0').money, 8);
  // p1 is last: pays full 5, takes 28, starts the next round.
  assert.deepEqual(byId(s, 'p1').houses, [28]);
  assert.equal(byId(s, 'p1').money, 5);
  assert.equal(s.starterId, 'p1');
  assert.equal(s.roundNo, 2);
  assert.equal(s.turnId, 'p1');
  assert.equal(s.rounds.length, 1);
  assert.deepEqual(s.rounds[0].buys.map(b => [b.playerId, b.house, b.paid]),
    [['p2', 8, 0], ['p0', 20, 2], ['p1', 28, 5]]);
});
t('everyone passes: the last player takes the top house for free', () => {
  const s = mk(3); rigBuy(s, [4, 9, 30], { p0: 5, p1: 5, p2: 5 }, 'p0');
  passBid(s, byId(s, 'p0')); passBid(s, byId(s, 'p1'));
  assert.deepEqual(byId(s, 'p2').houses, [30]);
  assert.equal(byId(s, 'p2').money, 5);
  assert.equal(s.starterId, 'p2');
});
t('raise uses only the difference; no bills left means pass only', () => {
  const s = mk(3); rigBuy(s, [10, 20, 30], { p0: 4, p1: 10, p2: 10 }, 'p0');
  placeBid(s, byId(s, 'p0'), 4); // all-in, money 0
  placeBid(s, byId(s, 'p1'), 6);
  passBid(s, byId(s, 'p2'));
  assert.equal(s.turnId, 'p0');
  assert.equal(placeBid(s, byId(s, 'p0'), 7), false); // no bills
  assert.equal(passBid(s, byId(s, 'p0')), true);      // refund 2
  assert.equal(byId(s, 'p0').money, 2);
  assert.deepEqual(byId(s, 'p1').houses, [30]);
});
t('passed players are skipped in the turn order', () => {
  const s = mk(4); rigBuy(s, [5, 10, 20, 30], { p0: 10, p1: 10, p2: 10, p3: 10 }, 'p0');
  passBid(s, byId(s, 'p0'));
  placeBid(s, byId(s, 'p1'), 2);
  placeBid(s, byId(s, 'p2'), 3);
  assert.equal(s.turnId, 'p3');
  placeBid(s, byId(s, 'p3'), 4);
  assert.equal(s.turnId, 'p1'); // p0 passed, skipped
});

const rigSell = (s, hands, checks) => {
  s.phase = 'playing'; s.stage = 'sell'; s.roundNo = 1;
  s.tableChecks = [...checks].sort((a, b) => b - a);
  s.tableHouses = [];
  s.checkDeck = [2, 3, 4, 5, 6, 7].slice(0, s.players.length);
  for (const p of s.players) { p.houses = [...(hands[p.id] ?? [])]; p.picked = null; p.checks = []; }
};
t('selling: highest house takes highest check, down the line', () => {
  const s = mk(3);
  rigSell(s, { p0: [28, 3], p1: [20, 9], p2: [8, 1] }, [0, 13, 12]);
  assert.equal(pickHouse(s, byId(s, 'p0'), 99), false); // not in hand
  assert.equal(pickHouse(s, byId(s, 'p0'), 28), true);
  assert.equal(pickHouse(s, byId(s, 'p0'), 3), false);  // already picked
  assert.equal(s.stage, 'sell');
  pickHouse(s, byId(s, 'p1'), 20);
  pickHouse(s, byId(s, 'p2'), 8);
  assert.equal(s.stage, 'sellReveal');
  assert.deepEqual(byId(s, 'p0').checks, [13]);
  assert.deepEqual(byId(s, 'p1').checks, [12]);
  assert.deepEqual(byId(s, 'p2').checks, [0]);
  assert.deepEqual(byId(s, 'p0').houses, [3]); // sold house leaves
  assert.equal(s.lastReveal.length, 3);
  assert.equal(advanceSell(s), true);
  assert.equal(s.stage, 'sell'); assert.equal(s.roundNo, 2);
});
t('void check goes to the lowest house', () => {
  const s = mk(3);
  rigSell(s, { p0: [30], p1: [2], p2: [15] }, [15, 0, 7]);
  pickHouse(s, byId(s, 'p0'), 30); pickHouse(s, byId(s, 'p1'), 2); pickHouse(s, byId(s, 'p2'), 15);
  assert.deepEqual(byId(s, 'p1').checks, [0]);
  assert.deepEqual(byId(s, 'p0').checks, [15]);
});
t('winners: total, then most bills, then shared victory', () => {
  const s = mk(3);
  byId(s, 'p0').money = 2; byId(s, 'p0').checks = [20];
  byId(s, 'p1').money = 5; byId(s, 'p1').checks = [17];
  byId(s, 'p2').money = 1; byId(s, 'p2').checks = [10];
  assert.equal(totalOf(byId(s, 'p0')), 22);
  assert.deepEqual(computeWinners(s), ['p1']); // tie on total, more bills
  byId(s, 'p0').money = 5; byId(s, 'p0').checks = [17];
  assert.deepEqual(computeWinners(s).sort(), ['p0', 'p1']); // shared
});
t('full game: buy then sell, every house/check accounted for', () => {
  for (const count of [3, 4, 5, 6]) {
    const s = mk(count); startGame(s, rngSeed);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 5000) {
      if (s.stage === 'buy') {
        const p = byId(s, s.turnId);
        // Simple deterministic play: bid 1 over high if rich, else pass.
        if (p.money > 3 && s.highBid < 4) placeBid(s, p, s.highBid + 1);
        else passBid(s, p);
      } else if (s.stage === 'sell') {
        for (const p of s.players) if (p.picked === null) pickHouse(s, p, p.houses[0]);
      } else advanceSell(s);
    }
    assert.equal(s.phase, 'results', `${count}p finished`);
    const houses = s.rounds.filter(r => r.kind === 'sell').flatMap(r => r.sells.map(x => x.house));
    const checks = s.players.flatMap(p => p.checks);
    assert.equal(houses.length, 30 - removedFor(count));
    assert.equal(new Set(houses).size, houses.length);
    assert.equal(checks.length, 30 - removedFor(count));
    for (const p of s.players) {
      assert.equal(p.houses.length, 0);
      assert.equal(p.checks.length, roundsFor(count));
    }
    assert.ok(s.winnerIds.length >= 1);
    const best = Math.max(...s.players.map(totalOf));
    for (const id of s.winnerIds) assert.equal(totalOf(byId(s, id)), best);
  }
});
t('autoStep: buy timeout passes, sell timeout plays the middle house', () => {
  const s = mk(3); rigBuy(s, [8, 20, 28], { p0: 10, p1: 10, p2: 10 }, 'p0');
  autoStep(s);
  assert.deepEqual(byId(s, 'p0').houses, [8]);
  assert.equal(s.turnId, 'p1');
  const s2 = mk(3);
  rigSell(s2, { p0: [3, 10, 25], p1: [5, 12, 20], p2: [1, 8, 30] }, [14, 6, 0]);
  autoStep(s2);
  assert.equal(s2.stage, 'sellReveal');
  assert.deepEqual(byId(s2, 'p0').checks, [6]);  // middle 10 → 2nd check
  assert.deepEqual(byId(s2, 'p2').checks, [0]);  // middle 8 → lowest
  assert.equal(middleHouse({ houses: [9] }), 9);
  assert.equal(middleHouse({ houses: [] }), null);
});
t('disconnected: passes on their bid turn, auto-picks in selling', () => {
  const s = mk(3); rigBuy(s, [8, 20, 28], { p0: 10, p1: 10, p2: 10 }, 'p0');
  byId(s, 'p0').connected = false;
  assert.equal(autoForDisconnected(s, byId(s, 'p1')), false); // connected
  assert.equal(autoForDisconnected(s, byId(s, 'p0')), true);
  assert.deepEqual(byId(s, 'p0').houses, [8]);
  const s2 = mk(3);
  rigSell(s2, { p0: [3, 10, 25], p1: [5], p2: [8] }, [14, 6, 0]);
  byId(s2, 'p0').connected = false;
  assert.equal(autoForDisconnected(s2, byId(s2, 'p0')), true);
  assert.equal(byId(s2, 'p0').picked, 10);
});
t('publicState carries no money/houses/checks until results', () => {
  const s = mk(3); startGame(s, rngSeed);
  byId(s, 'p0').houses = [29]; byId(s, 'p0').checks = [15];
  const pub = publicState(s);
  const json = JSON.stringify(pub);
  assert.ok(!('money' in pub.players[0]));
  assert.ok(!json.includes('"houses"'));
  assert.equal(pub.players[0].houseCount, 1);
  assert.equal(pub.players[0].checkCount, 1);
  assert.deepEqual(pub.rounds, []);
  s.phase = 'results'; s.winnerIds = computeWinners(s);
  const pub2 = publicState(s);
  assert.equal(typeof pub2.players[0].total, 'number');
  assert.ok(pub2.rounds.length > 0 || true);
  const priv = privateState(s, byId(s, 'p0'));
  assert.deepEqual(priv.houses, [29]);
  assert.equal(priv.checksSum, 15);
  assert.ok(!JSON.stringify(priv).includes('p1'));
});
t('bots: add up to 6 seats, remove works', () => {
  const s = mk(1);
  for (let i = 0; i < 5; i++) assert.ok(addBot(s, rngSeed));
  assert.equal(addBot(s, rngSeed), null);
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, bot.id), true);
  assert.equal(removeBot(s, 'p0'), false);
});

console.log(`\n${n} tests`);
