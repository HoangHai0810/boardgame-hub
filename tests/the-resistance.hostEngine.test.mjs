// The Resistance host-engine bot tests: bots added through the real
// engine actions play a full game against one scripted human.
// Run:
//   ./client/node_modules/.bin/esbuild client/src/games/the-resistance/hostEngine.ts --bundle --format=esm --outfile=games/the-resistance/hostEngine.mjs --log-level=error
//   node --test tests/the-resistance.hostEngine.test.mjs
// (then delete the generated .mjs file.)
import { strict as assert } from 'node:assert';
import { test as t } from 'node:test';
import { HostEngine } from '../games/the-resistance/hostEngine.mjs';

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

t('host adds and removes bots in the lobby; guests cannot', () => {
  const { e, host } = mkEngine();
  const guest = e.addPlayer('g1', 'Khách', false);
  e.handle(guest, { action: 'addBot' });
  assert.equal(e.state.players.length, 2, 'guest addBot ignored');
  e.handle(host, { action: 'addBot' });
  e.handle(host, { action: 'addBot' });
  assert.equal(e.state.players.length, 4);
  const bot = e.state.players.find(p => p.isBot);
  e.handle(host, { action: 'removeBot', targetId: bot.id });
  assert.equal(e.state.players.length, 3);
  e.handle(host, { action: 'removeBot', targetId: guest.id });
  assert.equal(e.state.players.length, 3, 'humans are not bot-removable');
});

t('bots receive no private snapshots', async () => {
  const { e, host, privTo } = mkEngine();
  e.handle(host, { action: 'addBot' });
  const botId = e.state.players.find(p => p.isBot).id;
  e.broadcast();
  assert.ok(!privTo.includes(botId), 'no priv sent to a bot');
  assert.ok(privTo.includes('host1'));
});

t('one human + four bots play a full game to results', async () => {
  const { e, host } = mkEngine();
  for (let i = 0; i < 4; i++) e.handle(host, { action: 'addBot' });
  e.state.config.turnSeconds = 0; // no phase clock: bots must drive themselves
  e.handle(host, { action: 'startGame' });
  assert.equal(e.state.phase, 'playing');
  let botProposed = false;
  const deadline = Date.now() + 120000;
  while (e.state.phase === 'playing' && Date.now() < deadline) {
    const s = e.state;
    if (s.stage === 'propose' && s.leaderId === host.id) {
      const size = { 5: [2, 3, 2, 3, 3] }[5][s.missionIndex];
      const team = [host.id, ...s.players.filter(p => p.id !== host.id).slice(0, size - 1).map(p => p.id)];
      e.handle(host, { action: 'proposeTeam', teamIds: team });
    } else if (s.stage === 'vote' && !s.votes[host.id]) {
      e.handle(host, { action: 'vote', choice: 'approve' });
    } else if (s.stage === 'mission' && (s.proposedTeam ?? []).includes(host.id) && !s.missionPlays[host.id]) {
      e.handle(host, { action: 'playMission', card: 'success' });
    }
    if (s.feed.some(f => f.kind === 'proposed' && f.by !== host.id)) botProposed = true;
    await sleep(250);
  }
  assert.equal(e.state.phase, 'results', 'game finished');
  assert.ok(e.state.winner === 'resistance' || e.state.winner === 'spies');
  assert.ok(botProposed, 'a bot led a proposal');
  assert.ok(e.state.missions.filter(m => m?.result).length >= 3, 'at least 3 missions resolved');
  e.dispose();
});
