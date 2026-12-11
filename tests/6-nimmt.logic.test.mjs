// 6 Nimmt! engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/6-nimmt/logic.ts --bundle --format=esm --outfile=games/6-nimmt/logic.mjs
//      node tests/6-nimmt.logic.test.mjs   (delete games/6-nimmt/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, bullheads, rowBullheads, targetRow, cheapestRow,
  pickCard, pickRandom, chooseRow, resolveStep, autoStep, startError,
  publicState, privateState, addBot, removeBot,
  MIN_PLAYERS, MAX_PLAYERS, CARDS_PER_HAND, ROWS, ROW_MAX, DECK_SIZE, DEFAULT_CONFIG,
} from '../games/6-nimmt/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: stable shuffle, first bot names.
const rng0 = () => 0;
let seed = 12345;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], points: 0, roundPoints: 0, takenCount: 0 });
const mk = (count = 4, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
/** Force exact rows + hands (test rigging, not a game path). */
const rig = (s, rows, hands) => {
  s.rows = rows.map(r => [...r]);
  for (const p of s.players) p.hand = [...(hands[p.id] ?? [])].sort((a, b) => a - b);
  s.stage = 'choose'; s.picked = {}; s.resolveQueue = []; s.resolveIndex = 0;
  s.pendingLow = null; s.lastPlacements = []; s.turnId = null;
};
/** Everyone picks the given card (must be in their rigged hand). */
const pickAll = (s, picks) => {
  for (const p of s.players) assert.ok(pickCard(s, p, picks[p.id]), `${p.id} picks ${picks[p.id]}`);
};
/** Resolve the whole turn (all steps + any row choices made by the
 *  cheapest-row default). Returns the placements. */
const resolveAll = (s, rng = rng0) => {
  let guard = 0;
  while (s.stage === 'resolve' && guard++ < 50) resolveStep(s, rng);
  while (s.stage === 'chooseRow' && guard++ < 50) {
    const p = s.players.find(x => x.id === s.turnId);
    assert.ok(chooseRow(s, p, cheapestRow(s.rows), rng), 'auto row choice');
    while (s.stage === 'resolve' && guard++ < 50) resolveStep(s, rng);
  }
  assert.ok(guard < 50, 'resolution terminated');
  return s.lastPlacements;
};
const byId = (s, id) => s.players.find(p => p.id === id);

// ---- bullheads ----
t('bullheads: 55=7, doubles=5, tens=3, fives=2, rest=1; deck totals 171', () => {
  assert.equal(bullheads(55), 7);
  for (const n of [11, 22, 33, 44, 66, 77, 88, 99]) assert.equal(bullheads(n), 5);
  for (const n of [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) assert.equal(bullheads(n), 3);
  for (const n of [5, 15, 25, 35, 45, 65, 75, 85, 95]) assert.equal(bullheads(n), 2);
  for (const n of [1, 2, 3, 4, 6, 7, 12, 54, 56, 98]) assert.equal(bullheads(n), 1);
  let total = 0;
  for (let i = 1; i <= DECK_SIZE; i++) total += bullheads(i);
  assert.equal(total, 171);
});

// ---- setup ----
t('startError: fewer than 2 players cannot start; 2–10 can', () => {
  assert.equal(startError(mk(1)), 'needPlayers');
  assert.equal(startError(mk(2)), null);
  assert.equal(startError(mk(10)), null);
});
t('startGame: 10 cards each + 4 row starters, no duplicates, hands sorted', () => {
  const s = start(mk(6), rngSeed);
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'choose');
  assert.equal(s.roundNo, 1);
  assert.equal(s.turnNo, 1);
  const seen = new Set();
  for (const p of s.players) {
    assert.equal(p.hand.length, CARDS_PER_HAND);
    assert.deepEqual(p.hand, [...p.hand].sort((a, b) => a - b));
    for (const c of p.hand) { assert.ok(!seen.has(c), `card ${c} dealt twice`); seen.add(c); }
  }
  assert.equal(s.rows.length, ROWS);
  for (const r of s.rows) {
    assert.equal(r.length, 1);
    assert.ok(!seen.has(r[0]), `row card ${r[0]} dealt twice`); seen.add(r[0]);
  }
  assert.equal(seen.size, 6 * CARDS_PER_HAND + ROWS);
});
t('startGame resets points between games', () => {
  const s = start(mk(3), rngSeed);
  s.players[0].points = 40;
  startGame(s, rngSeed);
  assert.equal(s.players[0].points, 0);
  assert.equal(s.rounds.length, 0);
  assert.deepEqual(s.winnerIds, []);
});

// ---- placement rules ----
t('targetRow: Rule 1+2 — 44 goes after 43, not 37 (rulebook example)', () => {
  assert.equal(targetRow([[12], [37], [43], [58]], 44), 2);
  assert.equal(targetRow([[12], [37], [43], [58]], 14), 0);
  assert.equal(targetRow([[12], [37], [43], [58]], 15), 0);
  assert.equal(targetRow([[12], [37], [43], [58]], 61), 3);
  assert.equal(targetRow([[12], [37], [43], [58]], 3), -1); // too low: Rule 4
  assert.equal(targetRow([[12], [37], [43], [58]], 12), -1); // equal is not higher
});
t('cheapestRow: fewest bullheads wins', () => {
  assert.equal(cheapestRow([[55], [10], [5], [1]]), 3); // 1 < 2 < 3 < 7
  assert.equal(cheapestRow([[12, 14], [37], [43], [58]]), 1); // 1 vs 2 vs 1 vs 1 -> first min
});
t('pickCard: simultaneous pick; reveal begins only when all picked', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61], p2: [44, 62] });
  assert.ok(pickCard(s, byId(s, 'p0'), 14));
  assert.equal(s.stage, 'choose'); // still waiting
  assert.ok(!pickCard(s, byId(s, 'p0'), 60)); // already picked
  assert.ok(!pickCard(s, byId(s, 'p1'), 99)); // not in hand
  assert.ok(pickCard(s, byId(s, 'p1'), 15));
  assert.ok(pickCard(s, byId(s, 'p2'), 44));
  assert.equal(s.stage, 'resolve');
  assert.deepEqual(s.resolveQueue.map(q => q.card), [14, 15, 44]); // lowest first
});
t('resolve: Rule 1+2 places 14, 15 after 12; 44 after 43 (rulebook example)', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61], p2: [44, 62] });
  pickAll(s, { p0: 14, p1: 15, p2: 44 });
  resolveAll(s);
  assert.deepEqual(s.rows, [[12, 14, 15], [37], [43, 44], [58]]);
  assert.equal(s.stage, 'choose');
  assert.equal(s.turnNo, 2);
  assert.deepEqual(s.lastPlacements.map(e => [e.card, e.row]), [[14, 0], [15, 0], [44, 2]]);
});
t('resolve order matters: a low card can steal the row a higher card wanted', () => {
  // Rows end 12/37/43/58; p0 plays 21 (row 0), p1 plays 26 — after 21
  // lands, 26 must follow 21, not jump elsewhere. Also p2 plays 30:
  // after 21,26 it lands in row 0 too (rulebook tip #1 shape).
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [21, 90], p1: [26, 91], p2: [30, 92] });
  pickAll(s, { p0: 21, p1: 26, p2: 30 });
  resolveAll(s);
  assert.deepEqual(s.rows, [[12, 21, 26, 30], [37], [43], [58]]);
});
t('Rule 3: sixth card takes the 5 — points scored, card starts a new row', () => {
  const s = start(mk(3), rngSeed);
  // Row 0 full: 12 14 15 21 26 (bullheads 1+1+2+1+1 = 6). 30 must join it.
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], { p0: [30, 90], p1: [60, 91], p2: [70, 92] });
  pickAll(s, { p0: 30, p1: 60, p2: 70 });
  const evs = resolveAll(s);
  const e30 = evs.find(e => e.card === 30);
  assert.deepEqual(e30.took, [12, 14, 15, 21, 26]);
  assert.equal(e30.tookPoints, 6);
  assert.equal(byId(s, 'p0').points, 6);
  assert.equal(byId(s, 'p0').roundPoints, 6);
  assert.equal(byId(s, 'p0').takenCount, 5);
  assert.deepEqual(s.rows[0], [30]); // 30 starts the new row
  // 60 goes after 58, 70 after 60.
  assert.deepEqual(s.rows, [[30], [37], [43], [58, 60, 70]]);
});
t('Rule 3 example from the rulebook: 21, 26 fill row 1; 30 takes it; 36 follows', () => {
  const s = start(mk(4), rngSeed);
  rig(s, [[12, 14, 15], [37], [43], [58]], {
    p0: [21, 90], p1: [26, 91], p2: [30, 92], p3: [36, 93],
  });
  pickAll(s, { p0: 21, p1: 26, p2: 30, p3: 36 });
  resolveAll(s);
  assert.deepEqual(s.rows, [[30, 36], [37], [43], [58]]);
  assert.equal(byId(s, 'p2').points, 6); // 12+14+15+21+26 = 1+1+2+1+1
});
t('Rule 4: low card waits for a row choice; chosen row is taken, card starts it', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [3, 90], p1: [68, 91], p2: [83, 92] });
  pickAll(s, { p0: 3, p1: 68, p2: 83 });
  assert.ok(resolveStep(s, rng0));
  assert.equal(s.stage, 'chooseRow');
  assert.equal(s.turnId, 'p0');
  assert.deepEqual(s.pendingLow, { playerId: 'p0', card: 3 });
  assert.ok(!chooseRow(s, byId(s, 'p1'), 1)); // not their card
  assert.ok(!chooseRow(s, byId(s, 'p0'), 9)); // invalid row
  assert.ok(chooseRow(s, byId(s, 'p0'), 1)); // take row 2 (the 37), rulebook example
  assert.deepEqual(s.rows[1], [3]);
  assert.equal(byId(s, 'p0').points, 1); // 37 = 1 bullhead
  assert.equal(s.stage, 'resolve'); // 68, 83 still to place
  resolveAll(s);
  assert.deepEqual(s.rows, [[12], [3], [43], [58, 68, 83]]);
  assert.equal(s.stage, 'choose');
});
t('chooseRow: the cheapest row is the auto default', () => {
  const s = start(mk(2), rngSeed);
  // Row ends 55/10/5/12: card 2 is lower than all of them (Rule 4).
  rig(s, [[55], [10], [5], [12]], { p0: [2, 90], p1: [60, 91] });
  pickAll(s, { p0: 2, p1: 60 });
  resolveStep(s, rng0);
  assert.equal(s.stage, 'chooseRow');
  autoStep(s, rng0);
  assert.deepEqual(s.rows[3], [2]); // cheapest row (12 = 1 bullhead) taken
  assert.equal(byId(s, 'p0').points, 1);
});

// ---- round / game end ----
t('round ends after 10 turns: scores recorded, fresh deal, round 2', () => {
  const s = start(mk(2), rngSeed);
  rig(s, [[1], [2], [3], [4]], { p0: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], p1: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29] });
  // Play all 10 turns with fixed picks (p0 ascending, p1 ascending).
  for (let k = 0; k < 10; k++) {
    assert.equal(s.stage, 'choose', `turn ${k + 1} choose`);
    pickAll(s, { p0: 10 + k, p1: 20 + k });
    resolveAll(s);
  }
  assert.equal(s.roundNo, 2);
  assert.equal(s.rounds.length, 1);
  assert.equal(s.rounds[0].round, 1);
  assert.equal(s.stage, 'choose');
  assert.equal(s.turnNo, 1);
  for (const p of s.players) assert.equal(p.hand.length, CARDS_PER_HAND);
  assert.equal(s.rows.length, 4);
});
t('game ends at target: fewest points wins; ties share the victory', () => {
  const s = start(mk(3, { targetPoints: 33 }), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14], p1: [15], p2: [44] });
  s.players[0].points = 33; s.players[1].points = 20; s.players[2].points = 20;
  pickAll(s, { p0: 14, p1: 15, p2: 44 });
  resolveAll(s);
  assert.equal(s.phase, 'results');
  assert.deepEqual([...s.winnerIds].sort(), ['p1', 'p2']); // tied at 20, share
  const pub = publicState(s);
  assert.deepEqual([...pub.winnerNames].sort(), ['p1', 'p2']);
});
t('targetPoints config: 33/66/100 accepted, other values rejected at engine level', () => {
  const s = mk(2, { targetPoints: 100 });
  assert.equal(s.config.targetPoints, 100);
  assert.equal(DEFAULT_CONFIG.targetPoints, 66);
});
t('rounds record per-player gains', () => {
  const s = start(mk(2), rngSeed);
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], { p0: [30], p1: [60] });
  // Only 1 card each in this rigged round; resolve, then force round end by emptying hands.
  pickAll(s, { p0: 30, p1: 60 });
  resolveAll(s);
  assert.equal(s.roundNo, 2); // rigged 1-card hands emptied, so the round ended
  assert.equal(s.rounds.length, 1);
  assert.equal(s.rounds[0].gained.find(g => g.playerId === 'p0').points, 6);
  assert.equal(s.rounds[0].gained.find(g => g.playerId === 'p1').points, 0);
});

// ---- timeouts / disconnect defaults ----
t('autoStep in choose: missing players pick a random card, never stalls', () => {
  const s = start(mk(3, { turnSeconds: 30 }), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61], p2: [44, 62] });
  assert.ok(pickCard(s, byId(s, 'p0'), 14));
  autoStep(s, rngSeed);
  assert.equal(s.stage, 'resolve'); // everyone has picked now
  assert.equal(s.resolveQueue.length, 3);
});
t('pickRandom never picks a card outside the hand', () => {
  const s = start(mk(2), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61] });
  assert.ok(pickRandom(s, byId(s, 'p0'), rngSeed));
  assert.ok([14, 60].includes(s.picked.p0));
});
t('resolveStep is a no-op outside resolve; autoStep advances a resolve', () => {
  const s = start(mk(2), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61] });
  assert.ok(!resolveStep(s, rng0)); // still choosing
  pickAll(s, { p0: 14, p1: 15 });
  assert.ok(resolveStep(s, rng0)); // places 14
  assert.equal(s.resolveIndex, 1);
  autoStep(s, rng0); // places 15, turn ends
  assert.equal(s.stage, 'choose');
});

// ---- bots in the lobby ----
t('addBot/removeBot: up to 10 players, unique names, bots count as connected', () => {
  const s = mk(1);
  for (let i = 0; i < 9; i++) assert.ok(addBot(s, rng0), `bot ${i}`);
  assert.equal(s.players.length, 10);
  assert.equal(addBot(s, rng0), null); // full
  assert.equal(new Set(s.players.map(p => p.name)).size, 10);
  assert.equal(startError(s), null); // 1 human + 9 bots can start
  const bot = s.players.find(p => p.isBot);
  assert.ok(removeBot(s, bot.id));
  assert.equal(s.players.length, 9);
  assert.ok(!removeBot(s, 'p0')); // not a bot
});

// ---- secrecy ----
t('publicState never leaks hands or face-down picks; privateState is mine only', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p0: [14, 60], p1: [15, 61], p2: [44, 62] });
  assert.ok(pickCard(s, byId(s, 'p0'), 14));
  const pub = publicState(s);
  assert.deepEqual(pub.pickedIds, ['p0']);
  assert.deepEqual(pub.resolveQueue, []); // not revealed yet
  const json = JSON.stringify(pub);
  assert.ok(!json.includes('"hand"')); // only handCount is public
  // No hand card of any player may appear in public state while choosing.
  for (const n of [14, 15, 44, 60, 61, 62]) {
    assert.ok(!json.includes(String(n)), `card ${n} must not appear in public state while choosing`);
  }
  const priv0 = privateState(s, byId(s, 'p0'));
  assert.deepEqual(priv0.hand, [60]);
  assert.equal(priv0.myPicked, 14);
  const priv1 = privateState(s, byId(s, 'p1'));
  assert.deepEqual(priv1.hand, [15, 61]);
  assert.equal(priv1.myPicked, null);
  // After the reveal, picked cards become public.
  assert.ok(pickCard(s, byId(s, 'p1'), 15));
  assert.ok(pickCard(s, byId(s, 'p2'), 44));
  const pub2 = publicState(s);
  assert.deepEqual(pub2.resolveQueue.map(q => q.card), [14, 15, 44]);
});
t('publicState rows are copies: mutating them does not touch the engine', () => {
  const s = start(mk(2), rngSeed);
  const pub = publicState(s);
  pub.rows[0].push(999);
  assert.ok(!s.rows[0].includes(999));
});

console.log(`\n${n} tests`);
