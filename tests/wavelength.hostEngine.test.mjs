// Wavelength host-engine tests: bots added through the real engine
// actions play full games (teams + coop) against one scripted human.
// Run:
//   ./client/node_modules/.bin/esbuild client/src/games/wavelength/hostEngine.ts --bundle --format=esm --outfile=games/wavelength/hostEngine.mjs --log-level=error
//   node --test tests/wavelength.hostEngine.test.mjs
// (then delete the generated .mjs file.)
import { strict as assert } from 'node:assert';
import { test as t } from 'node:test';
import { HostEngine } from '../games/wavelength/hostEngine.mjs';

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

t('host adds/removes bots and shuffles teams; guests cannot', () => {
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
  e.handle(guest, { action: 'shuffleTeams' });
  e.handle(host, { action: 'shuffleTeams' });
  const before = guest.team;
  e.handle(guest, { action: 'switchTeam' });
  assert.notEqual(guest.team, before, 'player can switch own team');
});

t('psychic chat is dropped until the reveal; others chat freely', async () => {
  const { e, host } = mkEngine();
  const g1 = e.addPlayer('g1', 'Khách 1', false);
  const g2 = e.addPlayer('g2', 'Khách 2', false);
  const g3 = e.addPlayer('g3', 'Khách 3', false);
  e.handle(host, { action: 'startGame' });
  const s = e.state;
  assert.equal(s.phase, 'playing');
  const psy = s.players.find(p => p.id === s.psychicId);
  const talker = s.players.find(p => p.id !== psy.id);
  e.handle(psy, { action: 'chat', text: 'trái nữa đi' });
  assert.equal(s.chat.length, 0, 'psychic chat dropped in clue stage');
  e.handle(talker, { action: 'chat', text: 'nghĩ đi mọi người' });
  assert.equal(s.chat.length, 1, 'non-psychic chat delivered');
  e.handle(psy, { action: 'giveClue', bankIdx: 0 });
  assert.equal(s.stage, 'guess');
  await sleep(450); // chat rate limit is per player
  e.handle(psy, { action: 'chat', text: 'gần rồi' });
  assert.equal(s.chat.length, 1, 'psychic chat dropped in guess stage');
  for (const p of s.players.filter(p => p.id !== psy.id && p.team === s.activeTeam)) {
    e.handle(p, { action: 'setDial', pos: 50 });
    e.handle(p, { action: 'readyDial' });
  }
  assert.equal(s.stage, 'leftright');
  for (const p of s.players.filter(p => p.team !== s.activeTeam)) {
    e.handle(p, { action: 'voteSide', side: 'left' });
  }
  assert.equal(s.stage, 'reveal');
  await sleep(450);
  e.handle(psy, { action: 'chat', text: 'mở rồi, nói được rồi' });
  assert.equal(s.chat.length, 2, 'psychic chat allowed at reveal');
  e.dispose();
});

t('bots receive no private snapshots; only the Psychic gets a target', async () => {
  const { e, host, privTo } = mkEngine();
  for (let i = 0; i < 3; i++) e.handle(host, { action: 'addBot' });
  const botIds = e.state.players.filter(p => p.isBot).map(p => p.id);
  e.broadcast();
  for (const id of botIds) assert.ok(!privTo.includes(id), 'no priv sent to a bot');
  assert.ok(privTo.includes('host1'));
  e.dispose();
});

async function playWithBots(e, host, timeoutMs = 240000) {
  const deadline = Date.now() + timeoutMs;
  let botClued = false;
  while (e.state.phase === 'playing' && Date.now() < deadline) {
    const s = e.state;
    if (s.feed.some(f => f.kind === 'clue' && f.by !== host.id)) botClued = true;
    if (s.stage === 'clue' && s.psychicId === host.id) {
      e.handle(host, { action: 'giveClue', bankIdx: 0 });
    } else if (s.stage === 'guess') {
      const amGuesser = s.psychicId !== host.id && (s.mode === 'coop' || host.team === s.activeTeam);
      if (amGuesser && !s.readyIds.includes(host.id)) {
        e.handle(host, { action: 'setDial', pos: 50 });
        e.handle(host, { action: 'readyDial' });
      }
    } else if (s.stage === 'leftright' && host.team !== s.activeTeam && !s.lrVotes[host.id]) {
      e.handle(host, { action: 'voteSide', side: 'left' });
    } else if (s.stage === 'reveal') {
      e.handle(host, { action: 'skipReveal' });
    }
    await sleep(200);
  }
  return botClued;
}

t('one human + three bots play a full teams game to results', async () => {
  const { e, host } = mkEngine();
  for (let i = 0; i < 3; i++) e.handle(host, { action: 'addBot' });
  e.state.config.turnSeconds = 0; // bots must drive themselves
  e.handle(host, { action: 'startGame' });
  assert.equal(e.state.phase, 'playing');
  assert.equal(e.state.mode, 'teams');
  const botClued = await playWithBots(e, host);
  assert.equal(e.state.phase, 'results', 'game finished');
  assert.ok(e.state.winner === 0 || e.state.winner === 1);
  assert.ok(botClued, 'a bot gave a clue');
  assert.ok(e.state.rounds.length >= 3, 'several rounds played');
  e.dispose();
});

t('one human + one bot play a full coop game to results', async () => {
  const { e, host } = mkEngine();
  e.handle(host, { action: 'addBot' });
  e.state.config.turnSeconds = 0;
  e.handle(host, { action: 'startGame' });
  assert.equal(e.state.phase, 'playing');
  assert.equal(e.state.mode, 'coop');
  await playWithBots(e, host);
  assert.equal(e.state.phase, 'results', 'coop game finished');
  assert.ok(e.state.rounds.length >= 7, 'at least the 7 starting cards played');
  e.dispose();
});
