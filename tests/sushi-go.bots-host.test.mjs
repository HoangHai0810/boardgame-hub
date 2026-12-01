// Sushi Go! host-engine bot tests: bots added through the real engine
// actions draft a full 3-round game against one scripted human.
// Run:
//   ./client/node_modules/.bin/esbuild client/src/games/sushi-go/hostEngine.ts --bundle --format=esm --outfile=games/sushi-go/hostEngine.mjs --log-level=error
//   node --test tests/sushi-go.bots-host.test.mjs
// (then delete the generated .mjs file.)
import { strict as assert } from 'node:assert';
import { test as t } from 'node:test';
import { HostEngine } from '../games/sushi-go/hostEngine.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

function mkEngine() {
  const privTo = [];
  const hooks = {
    sendPub: () => {},
    sendPriv: (id) => { privTo.push(id); },
    sendError: () => {},
  };
  const e = new HostEngine('ABCDE', hooks);
  const host = e.addPlayer('host1', 'Hải', true);
  return { e, host, privTo };
}

t('host adds bots in the lobby; bots get no private snapshots', () => {
  const { e, host, privTo } = mkEngine();
  e.handle(host, { action: 'addBot' });
  e.handle(host, { action: 'addBot' });
  assert.equal(e.state.players.length, 3);
  const botIds = e.state.players.filter(p => p.isBot).map(p => p.id);
  e.broadcast();
  assert.ok(botIds.every(id => !privTo.includes(id)), 'no priv sent to bots');
});

t('one human + two bots draft a full game to results', async () => {
  const { e, host } = mkEngine();
  e.handle(host, { action: 'addBot' });
  e.handle(host, { action: 'addBot' });
  e.state.config.pickSeconds = 0; // no pick clock: bots must drive themselves
  e.handle(host, { action: 'startGame' });
  assert.equal(e.state.phase, 'playing');
  const deadline = Date.now() + 120000;
  while (e.state.phase !== 'results' && Date.now() < deadline) {
    const s = e.state;
    if (s.phase === 'playing' && !s.picks[host.id] && host.hand.length) {
      e.handle(host, { action: 'pickCards', cardIds: [host.hand[0].id], useChopsticks: false });
    } else if (s.phase === 'roundEnd') {
      e.handle(host, { action: 'nextRound' });
    }
    await sleep(200);
  }
  assert.equal(e.state.phase, 'results', 'game finished');
  assert.equal(e.state.roundScores.length, 3);
  assert.ok(e.state.winners && e.state.winners.length >= 1);
  const botScores = e.state.players.filter(p => p.isBot).map(p => p.score);
  assert.ok(botScores.every(sc => sc > 0), 'bots scored');
  e.dispose();
});
