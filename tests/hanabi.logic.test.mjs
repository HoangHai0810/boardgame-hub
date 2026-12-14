// Hanabi engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/hanabi/logic.ts --bundle --format=esm --outfile=games/hanabi/logic.mjs
//      node tests/hanabi.logic.test.mjs   (delete games/hanabi/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, buildDeck, handSizeFor, isPlayable, computeScore, scoreBand,
  giveClue, discardCard, playCard, passTurn, skipTurn, autoStep, startError,
  publicState, privateState, addBot, removeBot, legalClues,
  MIN_PLAYERS, MAX_PLAYERS, DECK_SIZE, CLUE_TOKENS_MAX, FUSE_TOKENS_MAX,
  COLORS, DEFAULT_CONFIG,
} from '../games/hanabi/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: stable shuffle, first bot names.
const rng0 = () => 0;
let seed = 12345;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], marks: [] });
const mk = (count = 3, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
/** Force exact hands/stacks/tokens (test rigging, not a game path). */
const rig = (s, hands, opts = {}) => {
  for (const p of s.players) {
    p.hand = [...(hands[p.id] ?? [])];
    p.marks = p.hand.map(() => ({}));
  }
  if (opts.marks) for (const p of s.players) p.marks = (opts.marks[p.id] ?? p.hand.map(() => ({}))).map(m => ({ ...m }));
  s.stacks = { white: 0, red: 0, blue: 0, yellow: 0, green: 0, ...(opts.stacks ?? {}) };
  s.deck = opts.deck !== undefined ? [...opts.deck] : [{ color: 'red', number: 1 }, { color: 'blue', number: 2 }];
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
const C = (color, number) => ({ color, number });

// ---- deck & deal ----
t('deck: 50 cards, per colour 3x1 2x2 2x3 2x4 1x5', () => {
  const d = buildDeck();
  assert.equal(d.length, DECK_SIZE);
  for (const color of COLORS) {
    const cs = d.filter(c => c.color === color);
    assert.equal(cs.length, 10);
    for (const [num, count] of [[1, 3], [2, 2], [3, 2], [4, 2], [5, 1]]) {
      assert.equal(cs.filter(c => c.number === num).length, count, `${color} ${num}`);
    }
  }
});
t('hand size: 5 at 2-3 players, 4 at 4-5 players', () => {
  assert.equal(handSizeFor(2), 5);
  assert.equal(handSizeFor(3), 5);
  assert.equal(handSizeFor(4), 4);
  assert.equal(handSizeFor(5), 4);
});
t('start deals the right hands and leaves the rest in the deck', () => {
  const s = start(mk(3));
  for (const p of s.players) assert.equal(p.hand.length, 5);
  assert.equal(s.deck.length, 50 - 15);
  assert.equal(s.clueTokens, 8);
  assert.equal(s.fuseTokens, 0);
  assert.equal(s.phase, 'playing');
  assert.equal(s.turnId, 'p0');
  const s4 = start(mk(4));
  for (const p of s4.players) assert.equal(p.hand.length, 4);
  assert.equal(s4.deck.length, 50 - 16);
});
t('startError: fewer than 2 players cannot start', () => {
  assert.equal(startError(mk(1)), 'needPlayers');
  assert.equal(startError(mk(2)), null);
});

// ---- clues ----
t('clue costs 1 token and marks ALL matching cards', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2), C('green', 4), C('blue', 3)], p2: [C('white', 5)] });
  assert.equal(giveClue(s, byId(s, 'p0'), 'p1', 'color', 'green'), true);
  assert.equal(s.clueTokens, 7);
  assert.deepEqual(byId(s, 'p1').marks, [{ color: 'green' }, { color: 'green' }, {}]);
  assert.equal(s.turnId, 'p1'); // turn advanced
  assert.equal(s.lastAction.kind, 'clue');
});
t('clue by number marks every card of that number', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2), C('blue', 2), C('red', 3)], p2: [] });
  assert.equal(giveClue(s, byId(s, 'p0'), 'p1', 'number', 2), true);
  assert.deepEqual(byId(s, 'p1').marks, [{ number: 2 }, { number: 2 }, {}]);
});
t('clue rejected: self, zero cards, 0 tokens, not your turn', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] });
  assert.equal(giveClue(s, byId(s, 'p0'), 'p0', 'color', 'red'), false); // self
  assert.equal(giveClue(s, byId(s, 'p0'), 'p1', 'color', 'red'), false); // zero cards
  assert.equal(giveClue(s, byId(s, 'p1'), 'p0', 'color', 'red'), false); // not your turn
  assert.equal(s.clueTokens, 8);
  assert.equal(s.turnId, 'p0');
  s.clueTokens = 0;
  assert.equal(giveClue(s, byId(s, 'p0'), 'p1', 'color', 'green'), false); // 0 tokens
  assert.equal(s.turnId, 'p0');
});
t('legalClues lists exactly the valid clues', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2), C('blue', 2)], p2: [C('white', 5)] });
  const clues = legalClues(s, byId(s, 'p0'));
  // p1: green, blue, 2 ; p2: white, 5
  assert.equal(clues.length, 5);
  assert.ok(clues.some(c => c.targetId === 'p1' && c.kind === 'color' && c.value === 'green'));
  assert.ok(clues.some(c => c.targetId === 'p2' && c.kind === 'number' && c.value === 5));
  s.clueTokens = 0;
  assert.equal(legalClues(s, byId(s, 'p0')).length, 0);
});

// ---- discard ----
t('discard regains a token, goes to the pile, draws a replacement', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 5, deck: [C('yellow', 4)] });
  assert.equal(discardCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.clueTokens, 6);
  assert.deepEqual(s.discards, [C('red', 1)]);
  assert.deepEqual(byId(s, 'p0').hand, [C('blue', 3), C('yellow', 4)]);
  assert.equal(s.deck.length, 0);
  assert.equal(s.turnId, 'p1');
});
t('discard is ILLEGAL at 8 clue tokens', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 8 });
  assert.equal(discardCard(s, byId(s, 'p0'), 0), false);
  assert.equal(byId(s, 'p0').hand.length, 1);
  assert.equal(s.turnId, 'p0');
});

// ---- play ----
t('play correct: stack rises, replacement drawn, turn advances', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 5)] }, { deck: [C('yellow', 4)] });
  assert.equal(isPlayable(s, C('red', 1)), true);
  assert.equal(isPlayable(s, C('red', 2)), false);
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.stacks.red, 1);
  assert.equal(s.fuseTokens, 0);
  assert.deepEqual(byId(s, 'p0').hand, [C('blue', 3), C('yellow', 4)]);
  assert.equal(s.lastAction.success, true);
});
t('play wrong: card discarded, fuse spent, no token regained', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 2)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 4, deck: [C('yellow', 4)] });
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.fuseTokens, 1);
  assert.equal(s.stacks.red, 0);
  assert.deepEqual(s.discards, [C('red', 2)]);
  assert.equal(s.clueTokens, 4);
  assert.equal(s.lastAction.success, false);
});
t('third fuse: immediate loss, score 0 (not the stack sum)', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 2)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { fuseTokens: 2, stacks: { red: 3, blue: 2 } });
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.phase, 'results');
  assert.equal(s.lost, true);
  assert.equal(s.score, 0);
  assert.deepEqual(s.winnerIds, []);
});
t('playing a 5 regains a clue token — lost when already at 8', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 5)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { stacks: { red: 4 }, clueTokens: 7, deck: [C('yellow', 4)] });
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.stacks.red, 5);
  assert.equal(s.clueTokens, 8);
  const s2 = mk(3);
  rig(s2, { p0: [C('red', 5)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { stacks: { red: 4 }, clueTokens: 8, deck: [C('yellow', 4)] });
  assert.equal(playCard(s2, byId(s2, 'p0'), 0), true);
  assert.equal(s2.clueTokens, 8); // bonus lost at 8
});
t('completing all 5 fireworks wins immediately with 25', () => {
  const s = mk(3);
  rig(s, { p0: [C('white', 5)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { stacks: { red: 5, blue: 5, yellow: 5, green: 5, white: 4 } });
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.phase, 'results');
  assert.equal(s.score, 25);
  assert.equal(s.lost, false);
  assert.deepEqual([...s.winnerIds].sort(), ['p0', 'p1', 'p2']);
});

// ---- final round ----
t('deck runs out: each player gets exactly one more turn, no draws', () => {
  const s = mk(3);
  rig(s, {
    p0: [C('red', 1), C('yellow', 1)],
    p1: [C('green', 2), C('red', 4)],
    p2: [C('white', 5), C('yellow', 2)],
  }, { deck: [C('yellow', 4)], clueTokens: 5 });
  // p0 plays red 1 and draws the last card -> final round opens (3 turns left)
  assert.equal(playCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.deck.length, 0);
  assert.equal(s.finalTurnsLeft, 3);
  assert.equal(byId(s, 'p0').hand.length, 2); // drew the last card
  // p1 discards (no draw in the final round), p2 clues, p0 plays -> game ends
  assert.equal(discardCard(s, byId(s, 'p1'), 0), true);
  assert.equal(byId(s, 'p1').hand.length, 1); // no replacement
  assert.equal(s.finalTurnsLeft, 2);
  assert.equal(giveClue(s, byId(s, 'p2'), 'p0', 'color', 'yellow'), true);
  assert.equal(s.finalTurnsLeft, 1);
  assert.equal(playCard(s, byId(s, 'p0'), 0), true); // yellow 1 -> stack 1
  assert.equal(s.phase, 'results');
  assert.equal(s.score, 2); // red 1 + yellow 1
  assert.deepEqual([...s.winnerIds].sort(), ['p0', 'p1', 'p2']);
});
t('final round opens on a discard-draw too, and the drawer is last', () => {
  const s = mk(2);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)] }, { deck: [C('blue', 1)], clueTokens: 5 });
  assert.equal(discardCard(s, byId(s, 'p0'), 0), true);
  assert.equal(s.finalTurnsLeft, 2);
  assert.equal(s.turnId, 'p1');
  assert.equal(giveClue(s, byId(s, 'p1'), 'p0', 'color', 'blue'), true);
  assert.equal(s.finalTurnsLeft, 1);
  assert.equal(playCard(s, byId(s, 'p0'), 0), true); // blue 1
  assert.equal(s.phase, 'results');
  assert.equal(s.score, 1);
});

// ---- scoring ----
t('score = sum of stack tops; scoreBand matches the rulebook table', () => {
  const s = mk(3);
  rig(s, { p0: [], p1: [], p2: [] }, { stacks: { red: 3, blue: 4, yellow: 1, green: 3, white: 5 } });
  assert.equal(computeScore(s), 16);
  assert.equal(scoreBand(0), 0); assert.equal(scoreBand(5), 0);
  assert.equal(scoreBand(6), 1); assert.equal(scoreBand(10), 1);
  assert.equal(scoreBand(11), 2); assert.equal(scoreBand(15), 2);
  assert.equal(scoreBand(16), 3); assert.equal(scoreBand(20), 3);
  assert.equal(scoreBand(21), 4); assert.equal(scoreBand(24), 4);
  assert.equal(scoreBand(25), 5);
});

// ---- secrecy: the heart of Hanabi ----
t('publicState never carries any hand; marks are public, cards are not', () => {
  const s = start(mk(3));
  const pub = publicState(s);
  assert.equal('hand' in pub.players[0], false);
  // Fresh start: discards empty, no actions yet — so NO hand card may
  // appear anywhere in the public JSON, in any form.
  const json = JSON.stringify(pub);
  for (const p of s.players) {
    for (const c of p.hand) {
      assert.ok(!json.includes(`"color":"${c.color}","number":${c.number}`),
        `leaked ${c.color} ${c.number} into public state`);
    }
  }
  assert.equal(pub.players[0].handCount, 5);
  assert.equal(pub.players[0].marks.length, 5);
});
t('privateState: I see everyone else hand, never my own', () => {
  const s = start(mk(3));
  const me = byId(s, 'p0');
  const priv = privateState(s, me);
  assert.equal('p0' in priv.hands, false);
  assert.deepEqual(priv.hands.p1, byId(s, 'p1').hand);
  assert.deepEqual(priv.hands.p2, byId(s, 'p2').hand);
  assert.equal(priv.myHandCount, 5);
  assert.equal(priv.myMarks.length, 5);
  // Another player's private view DOES contain my hand.
  const priv1 = privateState(s, byId(s, 'p1'));
  assert.deepEqual(priv1.hands.p0, me.hand);
});
t('clue marks travel in publicState but the cards behind them do not', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2), C('green', 4)], p2: [C('white', 5)] });
  giveClue(s, byId(s, 'p0'), 'p1', 'color', 'green');
  const pub = publicState(s);
  assert.deepEqual(pub.players[1].marks, [{ color: 'green' }, { color: 'green' }]);
  assert.equal(JSON.stringify(pub).includes('"green"') && !JSON.stringify(pub).includes('"number":2'), true);
});

// ---- turn order / pass / autoStep ----
t('turn passes clockwise and turnNo increments', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 7 });
  giveClue(s, byId(s, 'p0'), 'p1', 'color', 'green');
  assert.equal(s.turnId, 'p1');
  assert.equal(s.turnNo, 2);
  giveClue(s, byId(s, 'p1'), 'p2', 'color', 'white');
  assert.equal(s.turnId, 'p2');
});
t('actions rejected when it is not your turn', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] });
  assert.equal(playCard(s, byId(s, 'p1'), 0), false);
  assert.equal(discardCard(s, byId(s, 'p2'), 0), false);
  assert.equal(s.turnId, 'p0');
});
t('passTurn only works with an empty hand (final-round edge)', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] });
  assert.equal(passTurn(s, byId(s, 'p0')), false);
  byId(s, 'p0').hand = []; byId(s, 'p0').marks = [];
  assert.equal(passTurn(s, byId(s, 'p0')), true);
  assert.equal(s.turnId, 'p1');
});
t('a disconnected player never holds the turn (skip on disconnect)', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 7 });
  byId(s, 'p1').connected = false;
  // p0 clues p2; the turn must skip the disconnected p1 and land on p2.
  giveClue(s, byId(s, 'p0'), 'p2', 'color', 'white');
  assert.equal(s.turnId, 'p2');
  // Disconnecting the turn player skips them at once.
  const s2 = mk(3);
  rig(s2, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] });
  byId(s2, 'p1').connected = false;
  assert.equal(skipTurn(s2, byId(s2, 'p0')), true);
  assert.equal(s2.turnId, 'p2');
  assert.equal(s2.lastAction.kind, 'pass');
});
t('autoStep skips a disconnected turn player instead of acting for them', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 5 });
  byId(s, 'p0').connected = false;
  autoStep(s);
  assert.equal(s.turnId, 'p1');
  assert.equal(byId(s, 'p0').hand.length, 1); // no card was played for them
});
t('autoStep: discards the oldest unmarked card when legal', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { clueTokens: 5, deck: [C('yellow', 4)], marks: { p0: [{ color: 'red' }, {}] } });
  autoStep(s);
  assert.deepEqual(s.discards, [C('blue', 3)]); // unmarked slot discarded, not the marked red 1
  assert.equal(s.clueTokens, 6);
  assert.equal(s.turnId, 'p1');
});
t('autoStep: at 8 tokens gives a clue instead of discarding', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1)], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 8 });
  autoStep(s);
  assert.equal(s.clueTokens, 7);
  assert.equal(s.lastAction.kind, 'clue');
});
t('autoStep: a cardless player with no clue to give passes, never stalls', () => {
  const s = mk(3);
  rig(s, { p0: [], p1: [C('green', 2)], p2: [C('white', 5)] }, { clueTokens: 0, finalTurnsLeft: 2 });
  autoStep(s);
  assert.equal(s.turnId, 'p1');
  assert.equal(s.finalTurnsLeft, 1);
});

// ---- bots in the lobby ----
t('addBot/removeBot respect the 5-player cap', () => {
  const s = mk(2);
  assert.ok(addBot(s));
  assert.ok(addBot(s));
  assert.ok(addBot(s));
  assert.equal(s.players.length, 5);
  assert.equal(addBot(s), null);
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, bot.id), true);
  assert.equal(s.players.length, 4);
  assert.equal(removeBot(s, 'p0'), false); // humans cannot be removed as bots
});
t('marks shift with the hand when a card leaves', () => {
  const s = mk(3);
  rig(s, { p0: [C('red', 1), C('blue', 3), C('yellow', 2)], p1: [C('green', 2)], p2: [C('white', 5)] },
    { marks: { p0: [{ color: 'red' }, { number: 3 }, {}] }, deck: [C('green', 1)], clueTokens: 5 });
  discardCard(s, byId(s, 'p0'), 0);
  assert.deepEqual(byId(s, 'p0').hand, [C('blue', 3), C('yellow', 2), C('green', 1)]);
  assert.deepEqual(byId(s, 'p0').marks, [{ number: 3 }, {}, {}]);
});

console.log(`\n${n} logic tests run`);
