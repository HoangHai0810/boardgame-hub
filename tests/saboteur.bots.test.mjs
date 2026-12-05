// Saboteur bot brains + full bot games + host migration drive.
// Run:
//   client/node_modules/.bin/esbuild games/saboteur/logic.ts --bundle --format=esm --outfile=games/saboteur/logic.mjs
//   client/node_modules/.bin/esbuild games/saboteur/bots.ts --bundle --format=esm --outfile=games/saboteur/bots.mjs
//   client/node_modules/.bin/esbuild client/src/games/saboteur/hostEngine.ts --bundle --format=esm --outfile=/tmp/host-saboteur.mjs
//   node tests/saboteur.bots.test.mjs
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, playPath, playAction, discardCard, pickGold,
  goldPickCurrent, advanceAfterRoundEnd, addBot, removeBot, publicState,
  keyOf, MAX_PLAYERS,
} from '../games/saboteur/logic.mjs';
import {
  createBotMemory, updateBotMemory, botTurn, botPickGold,
  distToGoal, goalProbabilities, suspicionScore,
} from '../games/saboteur/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng stream (mulberry32) so bot games are reproducible.
const mkRng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const mkPlayer = (id, role = null, isBot = false) => ({
  id, name: id, isHost: id === 'p0', connected: true, isBot,
  role, hand: [], broken: [], gold: [], wins: 0,
});
const P = (edges, path = 'passage', id = `p-${edges.join('')}-${Math.random()}`) => ({ id, kind: 'path', path, edges });
const A = (kind, extra = {}, id = `${kind}-${Math.random()}`) => ({ id, kind, ...extra });
const byId = (s, id) => s.players.find(p => p.id === id);

/** A playing state with the given players; board = start + 3 goals. */
const mk = (players, goldAt = '8,0') => {
  const s = createGame('ABCDE');
  s.players = players;
  s.phase = 'playing'; s.round = 1;
  s.deck = []; s.discard = [];
  s.board = { '0,0': { x: 0, y: 0, kind: 'start' } };
  s.board['8,2'] = { x: 8, y: 2, kind: 'goal', isGold: goldAt === '8,2', faceDown: true, goalEdges: ['top', 'right'], rotated: false };
  s.board['8,0'] = { x: 8, y: 0, kind: 'goal', isGold: goldAt === '8,0', faceDown: true, goalEdges: ['top', 'right'], rotated: false };
  s.board['8,-2'] = { x: 8, y: -2, kind: 'goal', isGold: goldAt === '8,-2', faceDown: true, goalEdges: ['top', 'left'], rotated: false };
  s.turn = players[0]?.id ?? null;
  s.turnEndsAt = null;
  return s;
};
const layLine = (s, k) => {
  for (let x = 1; x <= k; x++) s.board[keyOf(x, 0)] = { x, y: 0, kind: 'tunnel', card: P(['right', 'left'], 'passage', `line-${x}`), rotated: false };
};
const execMove = (s, bot, move, rng) => {
  if (move.type === 'path') return playPath(s, bot, move.cardId, move.x, move.y, move.rotated, rng);
  if (move.type === 'action') return playAction(s, bot, move.cardId, move.target, rng);
  return discardCard(s, bot, move.cardId, rng);
};

/* ---- simulation harness: bots play through the real logic ---- */
function playBotGame(nPlayers, seed, { maxSteps = 1500, onMove = null, forceAllMiners = false } = {}) {
  const rng = mkRng(seed);
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 1; i < nPlayers; i++) addBot(s, rng);
  s.config.turnSeconds = 0;
  startGame(s, rng);
  if (forceAllMiners) s.players.forEach(p => { p.role = 'miner'; });
  const mem = createBotMemory();
  let steps = 0, rejected = 0, minerRounds = 0, rounds = 0;
  while (s.phase !== 'results' && steps < maxSteps) {
    updateBotMemory(mem, s);
    if (s.phase === 'playing') {
      const bot = byId(s, s.turn);
      const move = botTurn(s, bot, mem, rng);
      const ok = execMove(s, bot, move, rng);
      if (!ok) { rejected++; break; }
      steps++;
      if (onMove) onMove(s, bot, move, steps);
    } else if (s.phase === 'goldPick') {
      const picker = goldPickCurrent(s);
      if (!pickGold(s, picker, botPickGold(s, picker, rng), rng)) { rejected++; break; }
      steps++;
    } else if (s.phase === 'roundEnd') {
      rounds++;
      if (s.lastRound.winner === 'miners') minerRounds++;
      if (!advanceAfterRoundEnd(s, rng)) break;
      if (forceAllMiners) s.players.forEach(p => { p.role = 'miner'; });
    } else break;
  }
  return { s, mem, steps, rejected, minerRounds, rounds, finished: s.phase === 'results' };
}

t('addBot fills seats up to MAX_PLAYERS and removeBot only removes bots', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 0; i < MAX_PLAYERS - 1; i++) assert.ok(addBot(s, mkRng(i + 1)), `bot ${i}`);
  assert.equal(addBot(s, mkRng(99)), null, 'room full');
  assert.equal(removeBot(s, 'p0'), false, 'humans are not removable as bots');
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, bot.id), true);
  const names = new Set(s.players.map(p => p.name));
  assert.equal(names.size, s.players.length, 'bot names unique');
  assert.ok(s.players.filter(p => p.isBot).every(p => p.connected && !p.isHost), 'bots connected, never host');
});

t('publicState badges bots without leaking hands or roles', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  addBot(s, mkRng(3));
  addBot(s, mkRng(4));
  startGame(s, mkRng(5));
  const pub = publicState(s);
  assert.equal(pub.players[0].isBot, false);
  assert.equal(pub.players[1].isBot, true);
  assert.ok(pub.players.every(p => p.role === null && !('hand' in p)), 'roles/hands hidden during play');
});

t('distToGoal: 7 on an empty mine, 1 behind a line to x=6, dead-end forces a detour', () => {
  const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  assert.equal(distToGoal(publicState(s).board, '8,0'), 7);
  layLine(s, 6);
  assert.equal(distToGoal(publicState(s).board, '8,0'), 1);
  // A dead-end parked at (7,0) blocks the direct cell. The straight
  // line cards have no vertical edges, so no detour can branch off
  // them: the route must restart from the start card's top edge and
  // run (0,1)..(8,1) — 9 cards.
  s.board['7,0'] = { x: 7, y: 0, kind: 'tunnel', card: P(['left'], 'deadend', 'de-1'), rotated: false };
  assert.equal(distToGoal(publicState(s).board, '8,0'), 9);
  // With cross cards (all four edges) the detour branches at (6,0):
  // (6,1),(7,1),(8,1) — 3 cards.
  for (let x = 1; x <= 6; x++) s.board[keyOf(x, 0)] = { x, y: 0, kind: 'tunnel', card: P(['top', 'right', 'bottom', 'left'], 'passage', `cross-${x}`), rotated: false };
  assert.equal(distToGoal(publicState(s).board, '8,0'), 3);
});

t('goalProbabilities: peeked goals are 0/1, unknown split the rest', () => {
  const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  const bot = byId(s, 'p0');
  let probs = goalProbabilities(s, bot);
  assert.ok(Math.abs(probs['8,0'] - 1 / 3) < 1e-9 && Math.abs(probs['8,2'] - 1 / 3) < 1e-9);
  s.seenGoals.p0 = { '8,2': 'rock' };
  probs = goalProbabilities(s, bot);
  assert.equal(probs['8,2'], 0);
  assert.ok(Math.abs(probs['8,0'] - 0.5) < 1e-9 && Math.abs(probs['8,-2'] - 0.5) < 1e-9);
  s.seenGoals.p0 = { '8,2': 'rock', '8,0': 'gold' };
  probs = goalProbabilities(s, bot);
  assert.equal(probs['8,0'], 1);
  assert.equal(probs['8,-2'], 0);
});

t('miner bot opens a known gold goal and ends the round (spec test 2)', () => {
  const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  layLine(s, 6);
  const bot = byId(s, 'p0');
  bot.hand = [P(['right', 'left'], 'passage', 'win-card'), A('map', {}, 'map-1')];
  s.seenGoals.p0 = { '8,0': 'gold' };
  s.deck = [P(['top', 'bottom'], 'passage', 'deck-1')];
  const move = botTurn(s, bot, createBotMemory(), mkRng(11));
  assert.equal(move.type, 'path');
  assert.equal(move.cardId, 'win-card');
  assert.deepEqual([move.x, move.y], [7, 0]);
  assert.ok(execMove(s, bot, move, mkRng(12)), 'logic accepts the move');
  assert.equal(s.phase, 'goldPick');
  assert.equal(s.roundWinner, 'miners');
});

t('saboteur bot never opens a known gold goal and does not shorten its distance (spec test 3)', () => {
  const s = mk([mkPlayer('p0', 'saboteur', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner')]);
  layLine(s, 6);
  const bot = byId(s, 'p0');
  bot.hand = [P(['right', 'left'], 'passage', 'win-card'), P(['left'], 'deadend', 'de-card'), A('break', { tool: 'pick' }, 'break-1')];
  s.seenGoals.p0 = { '8,0': 'gold' };
  s.deck = [P(['top', 'bottom'], 'passage', 'deck-1'), P(['top', 'left'], 'passage', 'deck-2')];
  const before = distToGoal(publicState(s).board, '8,0');
  const move = botTurn(s, bot, createBotMemory(), mkRng(21));
  assert.ok(!(move.type === 'path' && move.cardId === 'win-card' && move.x === 7 && move.y === 0), 'must not play the winning passage');
  assert.ok(execMove(s, bot, move, mkRng(22)), 'logic accepts the move');
  assert.equal(s.board['8,0'].faceDown, true, 'gold goal stays face-down');
  assert.ok(distToGoal(publicState(s).board, '8,0') >= before, 'distance to gold did not shrink');
});

t('saboteur with only the winning passage discards or maps instead of opening gold', () => {
  const s = mk([mkPlayer('p0', 'saboteur', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner')]);
  layLine(s, 6);
  const bot = byId(s, 'p0');
  bot.hand = [P(['right', 'left'], 'passage', 'win-card'), A('map', {}, 'map-1')];
  s.seenGoals.p0 = { '8,0': 'gold' };
  s.deck = [P(['top', 'bottom'], 'passage', 'deck-1')];
  const move = botTurn(s, bot, createBotMemory(), mkRng(31));
  assert.ok(move.type !== 'path', `expected discard/map, got ${JSON.stringify(move)}`);
});

t('miner bot does not break tools without evidence (spec test 5 unit)', () => {
  const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner')]);
  const bot = byId(s, 'p0');
  bot.hand = [A('break', { tool: 'pick' }, 'break-1'), P(['top', 'bottom'], 'passage', 'v-card')];
  s.deck = [P(['top', 'left'], 'passage', 'deck-1')];
  const move = botTurn(s, bot, createBotMemory(), mkRng(41));
  assert.ok(!(move.type === 'action' && move.cardId === 'break-1'), 'no evidence, no break');
});

t('repair only unlocks a player broken on exactly one tool', () => {
  const mkCase = (broken) => {
    const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner')]);
    const bot = byId(s, 'p0');
    bot.hand = [A('repair', { tool: 'pick', tools: ['pick'] }, 'repair-1'), P(['top'], 'deadend', 'de-card')];
    byId(s, 'p1').broken = broken;
    s.deck = [P(['top', 'left'], 'passage', 'deck-1')];
    return { s, bot };
  };
  {
    const { s, bot } = mkCase(['pick']);
    const move = botTurn(s, bot, createBotMemory(), mkRng(51));
    assert.equal(move.type, 'action');
    assert.equal(move.target.playerId, 'p1', 'repairs the singly-broken teammate');
  }
  {
    const { s, bot } = mkCase(['pick', 'lamp']);
    const move = botTurn(s, bot, createBotMemory(), mkRng(51));
    assert.ok(!(move.type === 'action' && move.cardId === 'repair-1'), 'one repair cannot unlock a doubly-broken player');
  }
});

t('permutation leak: hidden roles/goals/hands/deck order never change the decision (spec test 1)', () => {
  // Reach a mid-game state with a bot to move.
  const rng = mkRng(777);
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 1; i < 6; i++) addBot(s, rng);
  s.config.turnSeconds = 0;
  startGame(s, rng);
  const mem = createBotMemory();
  let moves = 0;
  while (s.phase === 'playing' && moves < 30) {
    updateBotMemory(mem, s);
    const bot = byId(s, s.turn);
    assert.ok(execMove(s, bot, botTurn(s, bot, mem, rng), rng));
    moves++;
  }
  assert.equal(s.phase, 'playing', 'still mid-round for the permutation probe');
  updateBotMemory(mem, s);
  const bot = byId(s, s.turn);
  // The bot has peeked at nothing in this probe, so every face-down
  // goal's identity is hidden from it.
  s.seenGoals[bot.id] = {};
  const baseline = botTurn(s, bot, mem, mkRng(4242));
  const clone = () => JSON.parse(JSON.stringify(s));
  const variants = {
    'permute other roles': (v) => {
      const others = v.players.filter(p => p.id !== bot.id);
      const roles = others.map(p => p.role).reverse();
      others.forEach((p, i) => { p.role = roles[i] === p.role ? (p.role === 'miner' ? 'saboteur' : 'miner') : roles[i]; });
    },
    'permute hidden goal identities': (v) => {
      const goals = ['8,2', '8,0', '8,-2'].map(k => v.board[k]).filter(g => g.faceDown);
      const gold = goals.find(g => g.isGold);
      const rock = goals.find(g => !g.isGold);
      if (gold && rock) { gold.isGold = false; rock.isGold = true; [gold.goalEdges, rock.goalEdges] = [rock.goalEdges, gold.goalEdges]; }
    },
    'permute other hands (same counts)': (v) => {
      const others = v.players.filter(p => p.id !== bot.id);
      const all = others.flatMap(p => p.hand);
      all.reverse();
      let i = 0;
      for (const p of others) { const c = p.hand.length; p.hand = all.slice(i, i + c); i += c; }
    },
    'permute deck order': (v) => { v.deck.reverse(); },
    'permute gold deck order': (v) => { v.goldDeck.reverse(); },
  };
  for (const [name, mutate] of Object.entries(variants)) {
    const v = clone();
    mutate(v);
    const vBot = byId(v, bot.id);
    const vMem = createBotMemory();
    updateBotMemory(vMem, v);
    const move = botTurn(v, vBot, vMem, mkRng(4242));
    assert.deepEqual(move, baseline, `decision changed under: ${name}`);
  }
});

t('gold pick is blind: permuting gold values never changes the pick (spec test 1)', () => {
  const s = mk([mkPlayer('p0', 'miner', true), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner'), mkPlayer('p3', 'saboteur')]);
  layLine(s, 6);
  const bot = byId(s, 'p0');
  bot.hand = [P(['right', 'left'], 'passage', 'win-card')];
  s.goldDeck = [
    { id: 'g-a', value: 3 }, { id: 'g-b', value: 1 }, { id: 'g-c', value: 2 },
    { id: 'g-d', value: 1 }, { id: 'g-e', value: 2 },
  ];
  assert.ok(playPath(s, bot, 'win-card', 7, 0, false, mkRng(61)));
  assert.equal(s.phase, 'goldPick');
  assert.equal(goldPickCurrent(s).id, 'p0');
  const pick1 = botPickGold(s, bot, mkRng(99));
  const values = s.goldPick.cards.map(c => c.value);
  s.goldPick.cards.forEach((c, i) => { c.value = values[(i + 1) % values.length]; });
  const pick2 = botPickGold(s, bot, mkRng(99));
  assert.equal(pick1, pick2, 'pick depends only on ids + rng, never values');
});

t('ledger rebuild after host migration reproduces suspicion ranking (spec test 7)', () => {
  const rng = mkRng(2024);
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 1; i < 7; i++) addBot(s, rng);
  s.config.turnSeconds = 0;
  startGame(s, rng);
  const mem = createBotMemory();
  let moves = 0;
  while (s.phase === 'playing' && moves < 35) {
    updateBotMemory(mem, s);
    const bot = byId(s, s.turn);
    assert.ok(execMove(s, bot, botTurn(s, bot, mem, rng), rng));
    moves++;
  }
  updateBotMemory(mem, s);
  const ranking = (m) => s.players.map(p => [p.id, suspicionScore(m, s, p.id)]).sort((a, b) => b[1] - a[1]);
  const live = ranking(mem);
  const rebuilt = createBotMemory();
  updateBotMemory(rebuilt, s);
  const after = ranking(rebuilt);
  assert.deepEqual(after.map(([id]) => id), live.map(([id]) => id), 'same suspicion order after rebuild');
  for (let i = 0; i < live.length; i++) assert.ok(Math.abs(live[i][1] - after[i][1]) < 1e-9, 'same suspicion scores');
  // And the rebuilt memory still drives a legal move.
  if (s.phase === 'playing') {
    const bot = byId(s, s.turn);
    assert.ok(execMove(s, bot, botTurn(s, bot, rebuilt, rng), rng), 'bot acts after migration');
  }
});

t('no-saboteur round: miners break nobody early and the game completes (spec test 5)', () => {
  let earlyBreaks = 0;
  const r = playBotGame(4, 31337, {
    forceAllMiners: true,
    onMove: (s, bot, move, step) => {
      if (step <= 15 && move.type === 'action' && bot.hand.length >= 0) {
        const card = s.discard[s.discard.length - 1];
        if (card?.kind === 'break') earlyBreaks++;
      }
    },
  });
  assert.equal(earlyBreaks, 0, 'no breaks in the first 15 moves without a saboteur');
  assert.equal(r.rejected, 0);
  assert.ok(r.finished, 'game reaches results');
});

t('decision time at a 10-player mid-round table stays under ~50ms average (spec perf)', () => {
  // Play seeded 10-player games until one reaches a mid-round table:
  // at least 18 tunnel cards down and a bot to move.
  let s = null, mem = null;
  for (let seed = 555; seed < 575 && !s; seed++) {
    const rng = mkRng(seed);
    const cand = createGame('ABCDE');
    cand.players.push(mkPlayer('p0'));
    for (let i = 1; i < 10; i++) addBot(cand, rng);
    cand.config.turnSeconds = 0;
    startGame(cand, rng);
    const candMem = createBotMemory();
    let steps = 0;
    while (steps < 400) {
      updateBotMemory(candMem, cand);
      if (cand.phase === 'playing') {
        const tunnels = Object.values(cand.board).filter(c => c.kind === 'tunnel').length;
        if (tunnels >= 18) { s = cand; mem = candMem; break; }
        const bot = byId(cand, cand.turn);
        assert.ok(execMove(cand, bot, botTurn(cand, bot, candMem, rng), rng));
        steps++;
      } else if (cand.phase === 'goldPick') {
        const picker = goldPickCurrent(cand);
        assert.ok(pickGold(cand, picker, botPickGold(cand, picker, rng), rng));
        steps++;
      } else if (cand.phase === 'roundEnd') {
        assert.ok(advanceAfterRoundEnd(cand, rng));
      } else break;
    }
  }
  assert.ok(s, 'found a mid-round 10-player table');
  assert.equal(s.phase, 'playing');
  const bot = byId(s, s.turn);
  botTurn(s, bot, mem, mkRng(1)); // JIT warm-up
  const t0 = performance.now();
  const K = 20;
  for (let i = 0; i < K; i++) botTurn(s, bot, mem, mkRng(100 + i));
  const avg = (performance.now() - t0) / K;
  console.log(`  decision avg ${avg.toFixed(1)}ms over ${K} calls`);
  assert.ok(avg < 50, `avg decision ${avg.toFixed(1)}ms exceeds 50ms budget`);
});

t('bot-vs-bot games 3–10 players: zero rejected moves, all finish, sane miner win band (spec test 4)', () => {
  let games = 0, rejected = 0, unfinished = 0, minerRounds = 0, rounds = 0;
  const perCount = {};
  for (let nPlayers = 3; nPlayers <= 10; nPlayers++) {
    perCount[nPlayers] = { miner: 0, rounds: 0 };
    for (let i = 0; i < 30; i++) {
      const r = playBotGame(nPlayers, 9000 + nPlayers * 1000 + i * 17);
      games++;
      rejected += r.rejected;
      if (!r.finished) unfinished++;
      minerRounds += r.minerRounds;
      rounds += r.rounds;
      perCount[nPlayers].miner += r.minerRounds;
      perCount[nPlayers].rounds += r.rounds;
    }
  }
  const rate = minerRounds / rounds;
  console.log(`  ${games} games, miner rounds ${minerRounds}/${rounds} (${(rate * 100).toFixed(1)}%), per-count: ` +
    Object.entries(perCount).map(([n, v]) => `${n}p:${(100 * v.miner / Math.max(1, v.rounds)).toFixed(0)}%`).join(' '));
  assert.equal(rejected, 0, 'every bot move accepted by the logic');
  assert.equal(unfinished, 0, 'every game reaches results within the step limit');
  assert.ok(rate > 0.25 && rate < 0.75, `miner round-win rate ${(rate * 100).toFixed(1)}% outside sane band`);
});

/* ---- host-level: migration drives a pending bot without a turn clock ---- */
{
  const { HostEngine } = await import('/tmp/host-saboteur.mjs');
  n++;
  try {
    const hooks = { sendPub: () => {}, sendPriv: () => {}, sendError: () => {} };
    const e1 = new HostEngine('ABCDE', hooks);
    const host = e1.addPlayer('p0', 'Host', true);
    e1.handle(host, { action: 'addBot' });
    e1.handle(host, { action: 'addBot' });
    e1.handle(host, { action: 'setConfig', config: { turnSeconds: 0 } }); // "Tự do": no clock
    e1.handle(host, { action: 'startGame' });
    assert.equal(e1.state.phase, 'playing');
    // Force a bot's turn, then migrate: a fresh engine restores the
    // state and resumeTimers() must drive the bot on its own.
    const bot = e1.state.players.find(p => p.isBot);
    e1.state.turn = bot.id;
    e1.dispose();
    const e2 = new HostEngine('ABCDE', hooks);
    e2.state = e1.state;
    const feedBefore = e2.state.feed.length;
    const turnBefore = e2.state.turn;
    e2.resumeTimers();
    await new Promise(r => setTimeout(r, 4000));
    assert.ok(e2.state.feed.length > feedBefore || e2.state.turn !== turnBefore || e2.state.phase !== 'playing',
      'bot acted after migration without waiting for a turn clock');
    e2.dispose();
    console.log('PASS host migration: resumeTimers drives the pending bot (spec test 7)');
  } catch (e) {
    console.log('FAIL host migration: resumeTimers drives the pending bot (spec test 7)', e.message);
    process.exitCode = 1;
  }
}

console.log(`\n${n} tests`);
