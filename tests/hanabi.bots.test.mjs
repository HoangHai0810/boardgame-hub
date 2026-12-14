// Hanabi bot tests.
// Run: ./client/node_modules/.bin/esbuild games/hanabi/logic.ts --bundle --format=esm --outfile=games/hanabi/logic.mjs
//      ./client/node_modules/.bin/esbuild games/hanabi/bots.ts --bundle --format=esm --outfile=games/hanabi/bots.mjs
//      node tests/hanabi.bots.test.mjs   (delete the generated .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, giveClue, discardCard, playCard, passTurn,
  addBot, COLORS,
} from '../games/hanabi/logic.mjs';
import {
  botChooseAction, knownPlayableSlot, knownUselessSlot, botBestClue, botsOwingAction,
} from '../games/hanabi/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
let seed = 999;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id, isBot = false) => ({ id, name: id, isHost: id === 'p0', connected: true, isBot, hand: [], marks: [] });
const mk = (count = 3) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, true));
  return s;
};
const C = (color, number) => ({ color, number });
/** Force exact hands/stacks/tokens/marks (test rigging, not a game path). */
const rig = (s, hands, opts = {}) => {
  for (const p of s.players) {
    p.hand = [...(hands[p.id] ?? [])];
    p.marks = p.hand.map(() => ({}));
  }
  if (opts.marks) for (const p of s.players) p.marks = (opts.marks[p.id] ?? p.hand.map(() => ({}))).map(m => ({ ...m }));
  s.stacks = { white: 0, red: 0, blue: 0, yellow: 0, green: 0, ...(opts.stacks ?? {}) };
  s.deck = opts.deck !== undefined ? [...opts.deck] : [C('red', 1), C('blue', 2), C('yellow', 3), C('green', 4), C('white', 5)];
  s.clueTokens = opts.clueTokens ?? 8;
  s.fuseTokens = opts.fuseTokens ?? 0;
  s.finalTurnsLeft = opts.finalTurnsLeft ?? null;
  s.phase = 'playing';
  s.turnId = opts.turnId ?? s.players[0].id;
  s.turnNo = 1;
  s.lastAction = null;
  s.rounds = [];
};
const byId = (s, id) => s.players.find(p => p.id === id);

t('bot plays a card it knows is playable (colour + number marked)', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { marks: { p0: [{ color: 'red', number: 1 }, {}] } });
  assert.equal(knownPlayableSlot(s, byId(s, 'p0')), 0);
  assert.deepEqual(botChooseAction(s, byId(s, 'p0'), rng0), { action: 'play', slot: 0 });
});
t('bot plays when the number is known and every stack wants it', () => {
  const s = mk(3);
  rig(s, { p0: [C('green', 1), C('blue', 3)], p1: [C('red', 2)], p2: [C('white', 5)] },
    { marks: { p0: [{ number: 1 }, {}] } });
  assert.equal(knownPlayableSlot(s, byId(s, 'p0')), 0);
});
t('bot does NOT gamble: number known, only one colour could take it', () => {
  const s = mk(3);
  rig(s, { p0: [C('blue', 2), C('red', 3)], p1: [C('red', 2)], p2: [C('white', 5)] },
    { stacks: { red: 1 }, marks: { p0: [{ number: 2 }, {}] } });
  // Red stack is at 1 so a red 2 is playable; blue 2 is not (blue stack
  // is 0). The bot knows the number is 2 but not the colour — playing
  // would be a coin flip, so it must not play.
  assert.equal(knownPlayableSlot(s, byId(s, 'p0')), -1);
  const a = botChooseAction(s, byId(s, 'p0'), rng0);
  assert.notEqual(a.action, 'play');
});
t('bot discards a card it knows is useless (stack already passed it)', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { stacks: { red: 2 }, marks: { p0: [{ color: 'red', number: 1 }, {}] }, clueTokens: 5 });
  assert.equal(knownUselessSlot(s, byId(s, 'p0')), 0);
  assert.deepEqual(botChooseAction(s, byId(s, 'p0'), rng0), { action: 'discard', slot: 0 });
});
t('bot clues a playable card in a teammate hand', () => {
  const s = mk(3);
  rig(s, {
    p0: [C('red', 4), C('blue', 3)],
    p1: [C('green', 1), C('red', 2)], // green 1 is playable (stacks all 0)
    p2: [C('white', 5)],
  }, { clueTokens: 6 });
  const clue = botBestClue(s, byId(s, 'p0'), rng0);
  assert.ok(clue && clue.action === 'clue' && clue.targetId === 'p1');
  // The clue must mark the playable green 1 (colour green or number 1).
  assert.ok((clue.kind === 'color' && clue.value === 'green') || (clue.kind === 'number' && clue.value === 1));
  const a = botChooseAction(s, byId(s, 'p0'), rng0);
  assert.equal(a.action, 'clue');
});
t('bot never discards a known 5 while an unmarked card exists', () => {
  const s = mk(3);
  // No clue scores > 0 here (green 2 already passed, white 4 not yet
  // playable), so the bot falls through to discarding — and must pick
  // the unmarked blue 3, not the known red 5.
  rig(s, { p0: [C('red', 5), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 4)] },
    { marks: { p0: [{ number: 5 }, {}] }, clueTokens: 5, stacks: { green: 3, white: 0 } });
  const a = botChooseAction(s, byId(s, 'p0'), rng0);
  assert.equal(a.action, 'discard');
  assert.equal(a.slot, 1); // the unmarked blue 3, not the known red 5
});

/** Honesty: shuffling the bot's own hand (keeping its marks) must not
 *  change any decision — the bot never reads its own cards. */
t('bot decisions are invariant to its own hand identities (permutation)', () => {
  const mkState = () => {
    const s = mk(4);
    rig(s, {
      p0: [C('red', 1), C('blue', 3), C('yellow', 2), C('green', 4)],
      p1: [C('green', 1), C('red', 2), C('blue', 4), C('white', 3)],
      p2: [C('white', 5), C('yellow', 1), C('red', 3), C('green', 2)],
      p3: [C('blue', 1), C('white', 2), C('yellow', 4), C('red', 4)],
    }, {
      stacks: { red: 1, green: 0, blue: 0, yellow: 0, white: 0 },
      clueTokens: 6,
      marks: {
        p0: [{ color: 'red', number: 1 }, {}, { number: 2 }, { color: 'green' }],
        p1: [{}, {}, {}, {}], p2: [{}, {}, {}, {}], p3: [{}, {}, {}, {}],
      },
    });
    return s;
  };
  for (const turnId of ['p0', 'p1', 'p2', 'p3']) {
    const s1 = mkState(); s1.turnId = turnId;
    const a1 = botChooseAction(s1, byId(s1, turnId), rng0);
    const s2 = mkState(); s2.turnId = turnId;
    // Permute ONLY the bot's own hand; marks stay in place.
    const bot = byId(s2, turnId);
    bot.hand = [...bot.hand].reverse();
    const a2 = botChooseAction(s2, bot, rng0);
    assert.deepEqual(a2, a1, `turn ${turnId}: ${JSON.stringify(a1)} vs ${JSON.stringify(a2)}`);
  }
});

/** 200 bot-only games: every game must terminate, every bot action
 *  must be accepted by the engine, no game stalls. */
t('200 bot-only games all terminate with valid moves', () => {
  let wins = 0, losses = 0, totalScore = 0, minScore = 99, maxScore = 0, rejected = 0;
  for (let g = 0; g < 200; g++) {
    seed = 1000 + g * 7919;
    const nPlayers = 2 + (g % 4); // 2..5 players
    const s = createGame('TEST');
    for (let i = 0; i < nPlayers; i++) s.players.push(mkPlayer('p' + i, true));
    startGame(s, rngSeed);
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 500) {
      const bot = byId(s, s.turnId);
      assert.ok(bot, 'turn player exists');
      const a = botChooseAction(s, bot, rngSeed);
      let ok = false;
      if (!a) { rejected++; break; }
      if (a.action === 'play') ok = playCard(s, bot, a.slot, rngSeed);
      else if (a.action === 'discard') ok = discardCard(s, bot, a.slot, rngSeed);
      else if (a.action === 'clue') ok = giveClue(s, bot, a.targetId, a.kind, a.value);
      else if (a.action === 'pass') ok = passTurn(s, bot);
      if (!ok) { rejected++; break; }
    }
    assert.equal(s.phase, 'results', `game ${g} stalled (guard=${guard})`);
    assert.ok(s.score >= 0 && s.score <= 25);
    if (s.lost) losses++; else wins++;
    totalScore += s.score;
    minScore = Math.min(minScore, s.score);
    maxScore = Math.max(maxScore, s.score);
  }
  assert.equal(rejected, 0, `${rejected} rejected bot moves`);
  console.log(`    (info) 200 bot games: wins=${wins} fuse-losses=${losses} avgScore=${(totalScore / 200).toFixed(1)} min=${minScore} max=${maxScore}`);
});

t('botsOwingAction lists only the bot whose turn it is', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { turnId: 'p1' });
  assert.deepEqual(botsOwingAction(s).map(p => p.id), ['p1']);
  s.turnId = null;
  assert.deepEqual(botsOwingAction(s), []);
});

console.log(`\n${n} bot tests run`);
