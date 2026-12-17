// No Thanks! bot tests.
// Run: ./client/node_modules/.bin/esbuild games/no-thanks/bots.ts --bundle --format=esm --outfile=games/no-thanks/bots.mjs
//      node tests/no-thanks.bots.test.mjs   (delete games/no-thanks/bots.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, nextRound, passCard, takeCard, addBot,
} from '../games/no-thanks/logic.mjs';
import { botChoose, botsOwingAction } from '../games/no-thanks/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 20261217;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkBotGame = (count, mode = 'classic', rounds = 1) => {
  const s = createGame('ABCDE');
  s.players.push({ id: 'p0', name: 'p0', isHost: true, connected: true, chips: 0, cards: [], total: 0, roundScores: [] });
  for (let i = 1; i < count; i++) addBot(s, rngSeed);
  s.config.mode = mode; s.config.rounds = rounds;
  startGame(s, rngSeed);
  return s;
};
const playOut = (s) => {
  let guard = 0;
  while (s.phase !== 'results' && guard++ < 20000) {
    if (s.phase === 'roundEnd') { nextRound(s, rngSeed); continue; }
    const p = s.players.find(x => x.id === s.turnId);
    const act = botChoose(s, p, rngSeed);
    const ok = act === 'pass' ? passCard(s, p) : takeCard(s, p);
    assert.ok(ok, `illegal bot action ${act} chips=${p.chips}`);
  }
  assert.equal(s.phase, 'results');
  return guard;
};

t('bot-only games finish legally at 3-7 seats, both modes, 1 and 4 rounds', () => {
  for (const nP of [3, 4, 5, 6, 7]) {
    for (const mode of ['classic', 'amigo']) {
      const s = mkBotGame(nP, mode, 1);
      playOut(s);
      assert.equal(s.takeLog.length, 24);
      assert.ok(s.winnerIds.length >= 1);
    }
  }
  const s4 = mkBotGame(5, 'classic', 4);
  playOut(s4);
  assert.equal(s4.takeLog.length, 96);
});
t('bots never pass with 0 chips and always take a free run card with chips', () => {
  const s = mkBotGame(4);
  const bot = s.players[1];
  s.turnId = bot.id; s.active = 30; s.pile = 0; bot.chips = 0; bot.cards = [];
  assert.equal(botChoose(s, bot, rngSeed), 'take');
  s.active = 15; s.pile = 3; bot.chips = 11; bot.cards = [13, 14]; // marginal 0, net -3
  assert.equal(botChoose(s, bot, rngSeed), 'take');
  s.active = 35; s.pile = 0; bot.cards = []; // naked 35, chip-rich: pass
  assert.equal(botChoose(s, bot, () => 0.5), 'pass');
});
t('permutation: choice ignores other players secret chips and deck order', () => {
  const s = mkBotGame(5);
  const bot = s.players[2];
  s.turnId = bot.id; s.active = 24; s.pile = 5; bot.chips = 6; bot.cards = [10, 11];
  const fixed = () => 0.42;
  const before = botChoose(s, bot, fixed);
  // Shuffle every secret a human in the bot seat could not see.
  s.players.forEach((p, i) => { if (p.id !== bot.id) p.chips = (i * 7) % 13; });
  s.deck.reverse();
  assert.equal(botChoose(s, bot, fixed), before);
});
t('botsOwingAction: only the turn bot', () => {
  const s = mkBotGame(4);
  s.turnId = 'p0';
  assert.deepEqual(botsOwingAction(s), []);
  s.turnId = s.players[1].id;
  assert.equal(botsOwingAction(s).length, 1);
  s.phase = 'results';
  assert.deepEqual(botsOwingAction(s), []);
});
t('bot scores are sane: average winning score well under a random player', () => {
  let winSum = 0, games = 0;
  for (let i = 0; i < 60; i++) {
    const s = mkBotGame(4);
    playOut(s);
    winSum += Math.min(...s.players.map(p => p.total));
    games++;
  }
  const avg = winSum / games;
  console.log('  avg winning score (4p):', avg.toFixed(1));
  assert.ok(avg < 25, `avg winning score ${avg}`);
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
