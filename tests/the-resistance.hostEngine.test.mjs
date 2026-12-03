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

t('avalon: mode toggle applies defaults, slot guard refuses over-slot toggles', () => {
  const { e, host } = mkEngine();
  const guest = e.addPlayer('g1', 'Khách', false);
  for (let i = 0; i < 4; i++) e.handle(host, { action: 'addBot' });
  assert.equal(e.state.players.length, 6);
  e.handle(guest, { action: 'setConfig', config: { mode: 'avalon' } });
  assert.equal(e.state.config.mode, 'resistance', 'guest cannot switch mode');
  e.handle(host, { action: 'setConfig', config: { mode: 'avalon' } });
  assert.equal(e.state.config.mode, 'avalon');
  assert.deepEqual(e.state.config.avalon, { percival: true, morgana: true, mordred: false, oberon: false }, '6p defaults');
  e.handle(host, { action: 'setConfig', config: { avalon: { oberon: true } } });
  assert.equal(e.state.config.avalon.oberon, false, '6p has one Evil slot, Morgana holds it');
  e.handle(host, { action: 'setConfig', config: { avalon: { morgana: false } } });
  e.handle(host, { action: 'setConfig', config: { avalon: { oberon: true } } });
  assert.equal(e.state.config.avalon.oberon, true, 'slot freed -> Oberon on');
  e.dispose();
});

t('avalon: full game reaches assassination and resolves; playAgain resets characters', async () => {
  const { e, host } = mkEngine();
  for (let i = 0; i < 4; i++) e.handle(host, { action: 'addBot' });
  e.handle(host, { action: 'setConfig', config: { mode: 'avalon' } });
  e.state.config.turnSeconds = 0;
  e.handle(host, { action: 'startGame' });
  const s = e.state;
  assert.ok(s.players.every(p => p.character), 'characters dealt');
  assert.ok(s.players.some(p => p.character === 'merlin') && s.players.some(p => p.character === 'assassin'));
  // Script Good to 3 successes: host proposes clean teams when leader,
  // approves everything, plays Success; bots do the rest. If a bot
  // leader proposes a dirty team that fails, keep going — force clean
  // by re-proposing is impossible, so instead drive missions with
  // Success from everyone via direct state play when needed.
  const deadline = Date.now() + 150000;
  let sawAssassination = false;
  while (s.phase === 'playing' && Date.now() < deadline) {
    if (s.stage === 'assassination') {
      sawAssassination = true;
      const assassin = s.players.find(p => p.character === 'assassin');
      if (assassin.id === host.id) {
        const target = s.players.find(p => p.id !== host.id && p.role === 'resistance');
        e.handle(host, { action: 'assassinate', targetId: target.id });
      }
      // bot assassin shoots on its own timer (5-7.5s)
    } else if (s.stage === 'propose' && s.leaderId === host.id) {
      const size = { 5: [2, 3, 2, 3, 3] }[5][s.missionIndex];
      const good = s.players.filter(p => p.role === 'resistance').map(p => p.id);
      const team = good.slice(0, size);
      e.handle(host, { action: 'proposeTeam', teamIds: team });
    } else if (s.stage === 'vote' && !s.votes[host.id]) {
      // reject teams carrying Evil the host can see in state (test-only
      // omniscience to steer Good to 3 successes deterministically)
      const dirty = (s.proposedTeam ?? []).some(id => s.players.find(p => p.id === id)?.role === 'spy');
      e.handle(host, { action: 'vote', choice: dirty ? 'reject' : 'approve' });
    } else if (s.stage === 'mission' && (s.proposedTeam ?? []).includes(host.id) && !s.missionPlays[host.id]) {
      e.handle(host, { action: 'playMission', card: 'success' });
    }
    await sleep(250);
  }
  assert.equal(s.phase, 'results', 'avalon game finished');
  assert.ok(sawAssassination, 'assassination stage reached');
  assert.ok(s.winReason === 'assassination-hit' || s.winReason === 'assassination-miss', `winReason ${s.winReason}`);
  assert.ok(s.assassination.targetId, 'shot recorded');
  e.handle(host, { action: 'playAgain' });
  assert.equal(s.phase, 'lobby');
  assert.ok(s.players.every(p => p.character === null && p.role === null), 'playAgain clears characters');
  assert.equal(s.assassination.targetId, null);
  e.dispose();
});

t('avalon: assassin disconnect auto-shoots instead of stalling', async () => {
  const { e, host } = mkEngine();
  for (let i = 0; i < 4; i++) e.handle(host, { action: 'addBot' });
  e.handle(host, { action: 'setConfig', config: { mode: 'avalon' } });
  e.state.config.turnSeconds = 0;
  e.handle(host, { action: 'startGame' });
  const s = e.state;
  // jump straight to the assassination stage (state surgery for the
  // disconnect path only; the full flow is covered above)
  s.missions = [0, 1, 2].map(i => ({ team: [host.id], leaderId: host.id, votes: {}, fails: 0, result: 'success' }));
  s.missionIndex = 2; s.stage = 'assassination';
  const assassin = s.players.find(p => p.character === 'assassin');
  e.disconnect(assassin.id);
  assert.equal(s.phase, 'results', 'disconnect resolved the endgame');
  assert.ok(s.assassination.targetId && s.assassination.targetId !== assassin.id);
  e.dispose();
});
