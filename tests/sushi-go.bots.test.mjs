// Sushi Go! bot brains + full bot games.
// Run: esbuild games/sushi-go/logic.ts + bots.ts (--bundle), then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, pickCards, advanceAfterRoundEnd,
  addBot, removeBot, publicState, MAX_PLAYERS,
} from '../games/sushi-go/logic.mjs';
import { botPick, cardValue } from '../games/sushi-go/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const mkRng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const C = (kind, i = 0) => ({ id: `${kind}-t${i}`, kind });
const mkPlayer = (id, isBot = false) => ({
  id, name: id, isHost: id === 'p0', connected: true, isBot,
  hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0,
});
const mk = (count = 3, seed = 7) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
  startGame(s, mkRng(seed));
  return s;
};

t('addBot fills to MAX_PLAYERS, removeBot only removes bots', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 0; i < MAX_PLAYERS - 1; i++) assert.ok(addBot(s, mkRng(i + 1)));
  assert.equal(addBot(s, mkRng(9)), null);
  assert.equal(removeBot(s, 'p0'), false);
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, bot.id), true);
  assert.equal(publicState(s).players[1].isBot, true);
});

t('bot completes a tempura pair and a sashimi set', () => {
  const s = mk(3);
  const bot = s.players[1];
  bot.tableau = [C('tempura', 1)];
  bot.hand = [C('egg', 1), C('tempura', 2), C('wasabi', 1), C('maki1', 1)];
  assert.equal(botPick(s, bot, () => 0).cardIds[0], 'tempura-t2');
  bot.tableau = [C('sashimi', 1), C('sashimi', 2)];
  bot.hand = [C('salmon', 1), C('sashimi', 3), C('dumpling', 1)];
  assert.equal(botPick(s, bot, () => 0).cardIds[0], 'sashimi-t3');
});

t('bot dips nigiri on wasabi and values squid over egg', () => {
  const s = mk(3);
  const bot = s.players[1];
  bot.tableau = [C('wasabi', 1)];
  bot.hand = [C('egg', 1), C('squid', 1), C('maki2', 1)];
  assert.equal(botPick(s, bot, () => 0).cardIds[0], 'squid-t1');
  assert.equal(cardValue(s, bot, C('squid', 9)), 9);
});

t('bot spends chopsticks on two strong cards, not on junk', () => {
  const s = mk(3);
  const bot = s.players[1];
  bot.tableau = [C('chopsticks', 1), C('sashimi', 1), C('sashimi', 2)];
  bot.hand = [C('sashimi', 3), C('squid', 1), C('egg', 1), C('maki1', 1), C('wasabi', 1)];
  const pick = botPick(s, bot, () => 0);
  assert.equal(pick.useChopsticks, true);
  assert.equal(pick.cardIds.length, 2);
  assert.ok(pick.cardIds.includes('sashimi-t3'));
  bot.hand = [C('egg', 2), C('maki1', 2), C('wasabi', 2), C('tempura', 5)];
  bot.tableau = [C('chopsticks', 1)];
  assert.equal(botPick(s, bot, () => 0).useChopsticks, false);
});

t('bot chases the maki lead and puddings when last', () => {
  const s = mk(3);
  const bot = s.players[1];
  s.players[0].tableau = [C('maki3', 1)];
  bot.tableau = [C('maki2', 1)];
  bot.hand = [C('maki2', 2), C('egg', 1)];
  assert.equal(botPick(s, bot, () => 0).cardIds[0], 'maki2-t2', 'overtakes the leader');
  s.round = 3;
  s.players[0].puddings = [C('pudding', 1), C('pudding', 2)];
  s.players[2].puddings = [C('pudding', 3)];
  bot.puddings = [];
  bot.hand = [C('pudding', 4), C('egg', 2)];
  assert.equal(botPick(s, bot, () => 0).cardIds[0], 'pudding-t4', 'dodges the pudding penalty');
});

t('full bot games finish 3 rounds with winners at 2-5 players', () => {
  for (const count of [2, 3, 4, 5]) {
    for (const seed of [3, 99]) {
      const s = mk(count, seed * 10 + count);
      const rng = mkRng(seed * 7 + count);
      let guard = 0;
      while (s.phase !== 'results' && guard++ < 400) {
        if (s.phase === 'playing') {
          for (const p of s.players) {
            if (!s.picks[p.id] && p.hand.length) {
              const pick = botPick(s, p, rng);
              assert.ok(pick.cardIds.length >= 1, 'bot always picks');
              assert.equal(pickCards(s, p, pick.cardIds, pick.useChopsticks, rng), true, 'engine accepts bot pick');
            }
          }
        } else if (s.phase === 'roundEnd') {
          assert.equal(advanceAfterRoundEnd(s, rng), true);
        }
      }
      assert.equal(s.phase, 'results', `${count}p seed ${seed}`);
      assert.equal(s.roundScores.length, 3);
      assert.ok(s.winners && s.winners.length >= 1);
      const top = Math.max(...s.players.map(p => p.score));
      assert.ok(s.winners.every(id => s.players.find(p => p.id === id).score === top));
    }
  }
});

t('bot beats a random picker over 20 seeded 2p games', () => {
  let botWins = 0, randWins = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = mk(2, seed * 31);
    const rng = mkRng(seed * 17);
    let guard = 0;
    while (s.phase !== 'results' && guard++ < 400) {
      if (s.phase === 'playing') {
        for (const p of s.players) {
          if (s.picks[p.id] || !p.hand.length) continue;
          if (p.id === 'p1') {
            const pick = botPick(s, p, rng);
            pickCards(s, p, pick.cardIds, pick.useChopsticks, rng);
          } else {
            pickCards(s, p, [p.hand[Math.floor(rng() * p.hand.length)].id], false, rng);
          }
        }
      } else if (s.phase === 'roundEnd') advanceAfterRoundEnd(s, rng);
    }
    if (s.winners.includes('p1') && s.winners.length === 1) botWins++;
    else if (s.winners.includes('p0') && s.winners.length === 1) randWins++;
  }
  assert.ok(botWins > randWins, `bot ${botWins} vs random ${randWins}`);
});

console.log(`\n${n} tests`);
