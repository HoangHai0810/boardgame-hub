// Trio bot tests: memory-only decisions, permutation (no secret peeking),
// full bot-only games.
// Run: ./client/node_modules/.bin/esbuild games/trio/bots.ts --bundle --format=esm --outfile=games/trio/bots.mjs
//      ./client/node_modules/.bin/esbuild games/trio/logic.ts --bundle --format=esm --outfile=games/trio/logic.mjs
//      node tests/trio.bots.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, reveal, advancePause, publicState, addBot, hasWon,
} from '../games/trio/logic.mjs';
import { createBotMemory, observe, botChooseReveal, botsOwingAction, MEMORY_CAP } from '../games/trio/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 13579;
const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const byId = (s, id) => s.players.find(p => p.id === id);

function botGame(nP, mode) {
  const s = createGame('BOT01');
  s.config.mode = mode; s.config.turnSeconds = 0;
  const host = { id: 'host', name: 'Host', isHost: true, connected: true, isBot: true, hand: [], trios: [] };
  s.players.push(host);
  for (let i = 1; i < nP; i++) addBot(s, rng);
  startGame(s, rng);
  const mems = new Map(s.players.map(p => [p.id, createBotMemory()]));
  let turns = 0;
  while (s.phase === 'playing' && turns++ < 5000) {
    if (s.stage === 'pause') {
      advancePause(s);
      for (const m of mems.values()) observe(m, publicState(s));
      continue;
    }
    const owing = botsOwingAction(s);
    assert.equal(owing.length, 1, 'exactly the turn bot owes a reveal');
    const bot = owing[0];
    const src = botChooseReveal(s, bot, mems.get(bot.id), rng);
    assert.ok(src, 'bot always chooses a reveal');
    assert.ok(reveal(s, bot, src), `bot reveal is legal: ${JSON.stringify(src)}`);
    for (const m of mems.values()) observe(m, publicState(s));
  }
  return { s, turns, mems };
}

t('bot-only games finish with a legal winner (3-6p, simple + spicy)', () => {
  for (const mode of ['simple', 'spicy']) {
    for (const nP of [3, 4, 5, 6]) {
      for (let g = 0; g < 12; g++) {
        const { s } = botGame(nP, mode);
        assert.equal(s.phase, 'results', `${mode} ${nP}p`);
        assert.equal(s.winnerIds.length, 1);
        assert.ok(hasWon(byId(s, s.winnerIds[0]).trios, mode));
      }
    }
  }
});
t('bots beat random play length: games end in a sane number of turns', () => {
  let total = 0; const games = 40;
  for (let g = 0; g < games; g++) total += botGame(4, 'simple').turns;
  const avg = total / games;
  console.log(`  avg bot-game steps (4p simple): ${avg.toFixed(1)}`);
  assert.ok(avg < 400, `avg ${avg} steps`);
});
t('memory: observed ends/middle remembered, trio collection invalidates, cap holds', () => {
  const s = createGame('MEM01');
  for (let i = 0; i < 3; i++) s.players.push({ id: 'p' + i, name: 'p' + i, isHost: i === 0, connected: true, hand: [], trios: [] });
  s.phase = 'playing'; s.stage = 'reveal'; s.turnId = 'p0'; s.turnNo = 1;
  byId(s, 'p0').hand = [8, 8]; byId(s, 'p1').hand = [2, 8]; byId(s, 'p2').hand = [3, 4];
  s.middle = [6, 6];
  const mem = createBotMemory();
  reveal(s, byId(s, 'p0'), { kind: 'middle', index: 0 }); // 6
  observe(mem, publicState(s));
  assert.equal(mem.knownMiddle.get(0), undefined, 'mid-turn: slot emptied, not yet remembered');
  reveal(s, byId(s, 'p0'), { kind: 'hand', playerId: 'p2', end: 'low' }); // 3 mismatch
  observe(mem, publicState(s));
  assert.equal(mem.knownMiddle.get(0)?.value, 6, 'after mismatch the card is back and remembered');
  assert.equal(mem.knownEnds.get('p2:low')?.value, 3);
  advancePause(s); observe(mem, publicState(s));
  // p1 reveals p0 high (8), p1 high (8), p0 high again (8) -> trio of 8s
  reveal(s, byId(s, 'p1'), { kind: 'hand', playerId: 'p0', end: 'high' }); observe(mem, publicState(s));
  reveal(s, byId(s, 'p1'), { kind: 'hand', playerId: 'p1', end: 'high' }); observe(mem, publicState(s));
  reveal(s, byId(s, 'p1'), { kind: 'hand', playerId: 'p0', end: 'high' }); observe(mem, publicState(s));
  assert.equal(s.pauseKind, 'trio');
  for (const e of mem.knownEnds.values()) assert.notEqual(e.value, 8, 'collected value forgotten');
  assert.ok(mem.knownEnds.size + mem.knownMiddle.size <= MEMORY_CAP);
});
t('permutation: bot choice ignores secret hands and middle values', () => {
  // Build a mid-game state, let the bot choose, then permute every
  // secret the bot cannot see (other hands' contents preserving counts,
  // face-down middle values) and require the same choice with same rng.
  for (let trial = 0; trial < 60; trial++) {
    const s = createGame('PERM1');
    s.config.turnSeconds = 0;
    s.players.push({ id: 'me', name: 'Me', isHost: true, connected: true, isBot: true, hand: [], trios: [] });
    for (let i = 0; i < 3; i++) addBot(s, rng);
    startGame(s, rng);
    const me = byId(s, 'me');
    const mem = createBotMemory();
    // Play a few bot turns so memory has content, then force my turn.
    for (let k = 0; k < 14 && s.phase === 'playing'; k++) {
      if (s.stage === 'pause') { advancePause(s); observe(mem, publicState(s)); continue; }
      const cur = byId(s, s.turnId);
      const src = botChooseReveal(s, cur, mem, rng);
      if (!src || !reveal(s, cur, src)) break;
      observe(mem, publicState(s));
    }
    if (s.phase !== 'playing') continue;
    if (s.stage === 'pause') advancePause(s);
    s.turnId = 'me';
    const fixedRng = () => 0.42;
    const choice1 = botChooseReveal(s, me, mem, fixedRng);
    // Permute secrets: rotate other players' hands among themselves
    // (re-sorted, counts may change -> instead rotate card VALUES
    // within the union, keeping each hand's size), shuffle middle.
    const others = s.players.filter(p => p.id !== 'me');
    const union = others.flatMap(p => p.hand);
    // rotate union by 1 (a real permutation of secret values)
    if (union.length > 1) union.push(union.shift());
    let at = 0;
    for (const p of others) { p.hand = union.slice(at, at + p.hand.length).sort((a, b) => a - b); at += p.hand.length; }
    const midVals = s.middle.filter(v => v !== null);
    if (midVals.length > 1) midVals.push(midVals.shift());
    let mi = 0;
    s.middle = s.middle.map(v => (v === null ? null : midVals[mi++]));
    const choice2 = botChooseReveal(s, me, mem, fixedRng);
    assert.deepEqual(choice2, choice1, `trial ${trial}: choice changed after secret permutation`);
  }
});
t('bot hunts a known pair and completes a known trio', () => {
  const s = createGame('HUNT1');
  for (let i = 0; i < 3; i++) s.players.push({ id: 'p' + i, name: 'p' + i, isHost: i === 0, connected: true, isBot: i === 0, hand: [], trios: [] });
  s.phase = 'playing'; s.stage = 'reveal'; s.turnId = 'p0'; s.turnNo = 1;
  byId(s, 'p0').hand = [5, 9]; byId(s, 'p1').hand = [3, 5]; byId(s, 'p2').hand = [4, 12];
  s.middle = [5, 6];
  const mem = createBotMemory();
  mem.knownEnds.set('p1:high', { value: 5, seq: 1 });
  mem.knownMiddle.set(0, { value: 5, seq: 1 });
  // Opening: known 5s are accessible three ways -> bot starts on a 5.
  let src = botChooseReveal(s, byId(s, 'p0'), mem, () => 0.5);
  assert.ok(reveal(s, byId(s, 'p0'), src));
  assert.equal(s.revealed[0].value, 5);
  observe(mem, publicState(s));
  src = botChooseReveal(s, byId(s, 'p0'), mem, () => 0.5);
  assert.ok(reveal(s, byId(s, 'p0'), src));
  assert.equal(s.revealed[1].value, 5, 'second reveal matches');
  observe(mem, publicState(s));
  src = botChooseReveal(s, byId(s, 'p0'), mem, () => 0.5);
  assert.ok(reveal(s, byId(s, 'p0'), src));
  assert.equal(s.pauseKind, 'trio');
  assert.deepEqual(byId(s, 'p0').trios, [5]);
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
