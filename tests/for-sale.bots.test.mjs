// For Sale bot tests: honesty (permutation), legality, full bot games.
// Run: ./client/node_modules/.bin/esbuild games/for-sale/bots.ts --bundle --format=esm --outfile=games/for-sale/bots.mjs
//      (logic.mjs must exist too) node tests/for-sale.bots.test.mjs
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, placeBid, passBid, pickHouse, advanceSell,
  addBot, totalOf,
} from '../games/for-sale/logic.mjs';
import { botChooseAction, botsOwingAction, botMaxBid, houseWorth } from '../games/for-sale/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 424242;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkBots = (count) => {
  const s = createGame('ABCDE');
  s.players.push({
    id: 'human', name: 'Human', isHost: true, connected: true,
    money: 0, houses: [], checks: [], bid: 0, passed: false, picked: null,
  });
  for (let i = 1; i < count; i++) addBot(s, rng);
  return s;
};
const playBotGame = (count) => {
  const s = mkBots(count);
  // Make the "human" seat a bot too for a full bot-only game.
  s.players[0].isBot = true;
  startGame(s, rng);
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 10000) {
    if (s.stage === 'sellReveal') { advanceSell(s); continue; }
    const owing = botsOwingAction(s);
    assert.ok(owing.length > 0, 'someone owes an action');
    for (const b of owing) {
      const a = botChooseAction(s, b);
      assert.ok(a, 'bot chose an action');
      let ok = false;
      if (a.action === 'bid') ok = placeBid(s, b, a.amount);
      else if (a.action === 'pass') ok = passBid(s, b);
      else if (a.action === 'pick') ok = pickHouse(s, b, a.house);
      assert.ok(ok, `bot action legal: ${JSON.stringify(a)}`);
      if (s.phase !== 'playing' || s.stage === 'sellReveal') break;
    }
  }
  assert.equal(s.phase, 'results');
  return s;
};

t('houseWorth is increasing, mean near the average check', () => {
  assert.ok(houseWorth(30) > houseWorth(15) && houseWorth(15) > houseWorth(1));
  const mean = Array.from({ length: 30 }, (_, i) => houseWorth(i + 1)).reduce((a, b) => a + b, 0) / 30;
  assert.ok(mean > 7.5 && mean < 8.5, `mean ${mean}`);
});
t('bot never bids on a weak table beyond 1, stretches for a great house', () => {
  const s = mkBots(4); startGame(s, rng);
  const bot = s.players[1];
  s.stage = 'buy'; s.roundNo = 1; s.turnId = bot.id; s.highBid = 0;
  s.tableHouses = [2, 4, 6, 9];
  assert.ok(botMaxBid(s, bot) <= 1, `weak cap ${botMaxBid(s, bot)}`);
  s.tableHouses = [3, 8, 15, 30];
  assert.ok(botMaxBid(s, bot) >= 3, `great cap ${botMaxBid(s, bot)}`);
});
t('permutation: shuffling other players secrets changes nothing', () => {
  for (let trial = 0; trial < 60; trial++) {
    const s = mkBots(5); startGame(s, rng);
    // Play a few bot moves to reach a mid-game state.
    for (let i = 0; i < 12 && s.phase === 'playing'; i++) {
      if (s.stage === 'sellReveal') { advanceSell(s); continue; }
      const owing = botsOwingAction(s);
      if (!owing.length) break;
      const b = owing[0]; const a = botChooseAction(s, b);
      if (a.action === 'bid') placeBid(s, b, a.amount);
      else if (a.action === 'pass') passBid(s, b);
      else pickHouse(s, b, a.house);
    }
    if (s.phase !== 'playing' || s.stage === 'sellReveal') continue;
    const owing = botsOwingAction(s);
    if (!owing.length) continue;
    const bot = owing[0];
    const before = botChooseAction(s, bot);
    // Scramble everyone else's money/houses/checks.
    for (const p of s.players) {
      if (p.id === bot.id) continue;
      p.money = Math.floor(rng() * 20);
      p.houses = [1 + Math.floor(rng() * 30)];
      p.checks = [Math.floor(rng() * 16)];
    }
    const after = botChooseAction(s, bot);
    assert.deepEqual(after, before, `trial ${trial}`);
  }
});
t('selling: dump smallest on poor checks, contest a jackpot', () => {
  const s = mkBots(4); startGame(s, rng);
  const bot = s.players[1];
  s.stage = 'sell'; bot.picked = null; bot.houses = [4, 12, 27];
  s.tableChecks = [4, 3, 2, 0];
  assert.deepEqual(botChooseAction(s, bot), { action: 'pick', house: 4 });
  s.tableChecks = [15, 9, 5, 0];
  assert.deepEqual(botChooseAction(s, bot), { action: 'pick', house: 27 });
  bot.houses = [2, 5, 9];
  assert.deepEqual(botChooseAction(s, bot), { action: 'pick', house: 2 }); // hopeless: dump
});
t('200 bot-only games finish with sane totals at every count', () => {
  const totals = [];
  for (let g = 0; g < 200; g++) {
    const count = 3 + (g % 4);
    const s = playBotGame(count);
    for (const p of s.players) {
      assert.ok(p.money >= 0, 'money never negative');
      totals.push(totalOf(p));
    }
    assert.ok(s.winnerIds.length >= 1);
  }
  const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
  const best = Math.max(...totals);
  console.log(`  bot totals: avg ${avg.toFixed(1)}, best ${best}, n=${totals.length}`);
  assert.ok(avg > 25 && avg < 60, `avg total ${avg}`);
});

console.log(`\n${n} tests`);
