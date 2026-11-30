// Saboteur engine unit tests. Run: esbuild games/saboteur/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, buildPathCards, buildActionCards, buildGoldDeck, buildPlayDeck,
  rolePool, handSize, startGame, startRound, availableCells, canPlaceAt,
  legalCellsForCard, playPath, playAction, discardCard, autoDiscard,
  drawGoldToValue, saboteurPayout, endRoundMiners, endRoundSaboteurs,
  pickGold, autoPickGold, goldPickCurrent, advanceAfterRoundEnd,
  publicState, privateState, nuggets, keyOf,
  MIN_PLAYERS, MAX_PLAYERS, ROUNDS, DEFAULT_CONFIG,
} from '../games/saboteur/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng = () => 0.5;
const mkPlayer = (id, role = null) => ({
  id, name: id, isHost: id === 'p0', connected: true,
  role, hand: [], broken: [], gold: [], wins: 0,
});
/** A playing state with the given players (roles + hands set by caller). */
const mk = (players, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  s.players = players;
  s.phase = 'playing'; s.round = 1;
  s.deck = []; s.discard = [];
  s.goldDeck = buildGoldDeck();
  s.board = { '0,0': { x: 0, y: 0, kind: 'start' } };
  s.turn = players[0]?.id ?? null;
  s.turnEndsAt = null;
  return s;
};
/** Add the 3 shuffled goals (gold in the middle) to a bare board. */
const withGoals = (s, goldAt = '8,0') => {
  s.board['8,2'] = { x: 8, y: 2, kind: 'goal', isGold: goldAt === '8,2', faceDown: true, goalEdges: ['top', 'right'], rotated: false };
  s.board['8,0'] = { x: 8, y: 0, kind: 'goal', isGold: goldAt === '8,0', faceDown: true, goalEdges: ['top', 'right'], rotated: false };
  s.board['8,-2'] = { x: 8, y: -2, kind: 'goal', isGold: goldAt === '8,-2', faceDown: true, goalEdges: ['top', 'left'], rotated: false };
  return s;
};
const P = (edges, path = 'passage', id = `p-${edges.join('')}-${Math.random()}`) => ({ id, kind: 'path', path, edges });
const A = (kind, extra = {}, id = `${kind}-${Math.random()}`) => ({ id, kind, ...extra });
/** Lay a horizontal passage line from x=1..k at y=0 (straight [left,right] cards). */
const layLine = (s, k) => {
  for (let x = 1; x <= k; x++) s.board[keyOf(x, 0)] = { x, y: 0, kind: 'tunnel', card: P(['right', 'left'], 'passage', `line-${x}`), rotated: false };
};

t('limits 3-10, 3 rounds, turn 45/60/90/free default 60', () => {
  assert.equal(MIN_PLAYERS, 3); assert.equal(MAX_PLAYERS, 10); assert.equal(ROUNDS, 3);
  assert.equal(DEFAULT_CONFIG.turnSeconds, 60);
});

t('deck composition: 40 path (31 passage + 9 dead-end), 27 action, 28 gold', () => {
  const paths = buildPathCards();
  assert.equal(paths.length, 40);
  assert.equal(paths.filter(c => c.path === 'passage').length, 31);
  assert.equal(paths.filter(c => c.path === 'deadend').length, 9);
  const count = (edges, path = 'passage') => paths.filter(c => c.path === path && c.edges.join() === edges.join()).length;
  assert.equal(count(['right', 'left']), 3);
  assert.equal(count(['top', 'bottom']), 4);
  assert.equal(count(['top', 'left']), 4);
  assert.equal(count(['top', 'right']), 5);
  assert.equal(count(['top', 'right', 'left']), 5);
  assert.equal(count(['top', 'right', 'bottom']), 5);
  assert.equal(count(['top', 'right', 'bottom', 'left']), 5);
  assert.equal(count(['top'], 'deadend'), 1);
  assert.equal(count(['right'], 'deadend'), 1);
  assert.equal(count(['top', 'right'], 'deadend'), 1);
  assert.equal(count(['top', 'bottom'], 'deadend'), 1);
  assert.equal(count(['top', 'left'], 'deadend'), 1);
  assert.equal(count(['right', 'left'], 'deadend'), 1);
  assert.equal(count(['top', 'right', 'bottom'], 'deadend'), 1);
  assert.equal(count(['top', 'right', 'left'], 'deadend'), 1);
  assert.equal(count(['top', 'right', 'bottom', 'left'], 'deadend'), 1);
  const acts = buildActionCards();
  assert.equal(acts.length, 27);
  assert.equal(acts.filter(c => c.kind === 'break').length, 9);
  assert.equal(acts.filter(c => c.kind === 'break' && c.tool === 'pick').length, 3);
  assert.equal(acts.filter(c => c.kind === 'repair').length, 9);
  assert.equal(acts.filter(c => c.kind === 'repair' && c.tools.length === 1).length, 6);
  assert.equal(acts.filter(c => c.kind === 'repair' && c.tools.length === 2).length, 3);
  assert.equal(acts.filter(c => c.kind === 'map').length, 6);
  assert.equal(acts.filter(c => c.kind === 'rockfall').length, 3);
  const gold = buildGoldDeck();
  assert.equal(gold.length, 28);
  assert.equal(gold.filter(c => c.value === 1).length, 16);
  assert.equal(gold.filter(c => c.value === 2).length, 8);
  assert.equal(gold.filter(c => c.value === 3).length, 4);
  assert.equal(buildPlayDeck().length, 67);
});

t('role pool table (players+1, one stays undealt)', () => {
  assert.deepEqual(rolePool(3), { saboteurs: 1, miners: 3 });
  assert.deepEqual(rolePool(4), { saboteurs: 1, miners: 4 });
  assert.deepEqual(rolePool(5), { saboteurs: 2, miners: 4 });
  assert.deepEqual(rolePool(6), { saboteurs: 2, miners: 5 });
  assert.deepEqual(rolePool(7), { saboteurs: 3, miners: 5 });
  assert.deepEqual(rolePool(8), { saboteurs: 3, miners: 6 });
  assert.deepEqual(rolePool(9), { saboteurs: 3, miners: 7 });
  assert.deepEqual(rolePool(10), { saboteurs: 4, miners: 7 });
  for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
    const r = rolePool(n);
    assert.equal(r.saboteurs + r.miners, n + 1);
  }
});

t('hand size 6 (3-5p), 5 (6-7p), 4 (8-10p)', () => {
  assert.equal(handSize(3), 6); assert.equal(handSize(5), 6);
  assert.equal(handSize(6), 5); assert.equal(handSize(7), 5);
  assert.equal(handSize(8), 4); assert.equal(handSize(10), 4);
});

t('startGame deals roles + hands, places start + 3 goals, random first turn', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2'), mkPlayer('p3')];
  startGame(s, rng);
  assert.equal(s.phase, 'playing');
  assert.equal(s.round, 1);
  assert.equal(s.deck.length, 67 - 4 * 6);
  for (const p of s.players) { assert.equal(p.hand.length, 6); assert.ok(p.role); assert.deepEqual(p.broken, []); }
  const roles = s.players.map(p => p.role);
  assert.equal(roles.filter(r => r === 'saboteur').length, 1);
  assert.ok(s.board['0,0'] && s.board['0,0'].kind === 'start');
  const goals = ['8,2', '8,0', '8,-2'].map(k => s.board[k]);
  assert.ok(goals.every(g => g.kind === 'goal' && g.faceDown));
  assert.equal(goals.filter(g => g.isGold).length, 1);
  assert.ok(s.players.some(p => p.id === s.turn));
  assert.equal(s.goldDeck.length, 28);
});

t('available cells: start neighbours only at setup; dead-ends do not extend', () => {
  const s = withGoals(mk([mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2')]));
  let cells = availableCells(s).map(c => keyOf(c.x, c.y)).sort();
  assert.deepEqual(cells, ['-1,0', '0,-1', '0,1', '1,0']);
  // Place a passage straight card at (1,0): network extends to (2,0).
  s.board['1,0'] = { x: 1, y: 0, kind: 'tunnel', card: P(['right', 'left']), rotated: false };
  cells = availableCells(s).map(c => keyOf(c.x, c.y)).sort();
  assert.ok(cells.includes('2,0'));
  // A dead-end at (2,0) does NOT extend to (3,0).
  s.board['2,0'] = { x: 2, y: 0, kind: 'tunnel', card: P(['right', 'left'], 'deadend'), rotated: false };
  cells = availableCells(s).map(c => keyOf(c.x, c.y)).sort();
  assert.ok(!cells.includes('3,0'));
  assert.ok(cells.includes('2,1') === false); // dead-end edges are stubs, no network past it
});

t('placement must fit every neighbour and connect to the start', () => {
  const s = withGoals(mk([mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2')]));
  const straight = P(['top', 'bottom']);
  // (1,0) from the start: straight vertical has no edge toward the start → illegal.
  assert.equal(canPlaceAt(s, straight, 1, 0, false), false);
  // Horizontal straight fits at (1,0) — and at (-1,0) on the other side.
  assert.equal(canPlaceAt(s, P(['right', 'left']), 1, 0, false), true);
  assert.equal(canPlaceAt(s, P(['right', 'left']), -1, 0, false), true);
  // Rotated 180° is the same card for a straight — still fits.
  assert.equal(canPlaceAt(s, P(['right', 'left']), 1, 0, true), true);
  // A corner needs an edge back toward the start: [top,left] fits at
  // (1,0) (left edge meets the start's right edge); [top,right] does not.
  assert.equal(canPlaceAt(s, P(['top', 'left']), 1, 0, false), true);
  assert.equal(canPlaceAt(s, P(['top', 'right']), 1, 0, false), false);
  // (3,0) is not reachable yet — no network there.
  assert.equal(canPlaceAt(s, P(['right', 'left']), 3, 0, false), false);
  // Occupied cell is never placeable.
  s.board['1,0'] = { x: 1, y: 0, kind: 'tunnel', card: P(['right', 'left']), rotated: false };
  assert.equal(canPlaceAt(s, P(['right', 'left']), 1, 0, false), false);
  // (2,0) after (1,0): a corner whose left edge is missing does not fit.
  assert.equal(canPlaceAt(s, P(['top', 'right']), 2, 0, false), false);
  assert.equal(canPlaceAt(s, P(['right', 'left']), 2, 0, false), true);
});

t('playPath places, draws, and passes the turn', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const p0 = s.players[0];
  const card = P(['right', 'left'], 'passage', 'hand-card');
  p0.hand = [card, A('map')];
  s.players[1].hand = [A('map', {}, 'k1')];
  s.players[2].hand = [A('map', {}, 'k2')];
  s.deck = [P(['top', 'bottom'], 'passage', 'draw-1')];
  assert.equal(playPath(s, p0, 'hand-card', 1, 0, false, rng), true);
  assert.equal(s.board['1,0'].kind, 'tunnel');
  assert.equal(p0.hand.length, 2); // played 1, drew 1
  assert.equal(s.turn, 'p1');
  assert.equal(s.deck.length, 0);
});

t('broken tool blocks path play but not actions or discard', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const p0 = s.players[0];
  p0.broken = ['pick'];
  p0.hand = [P(['right', 'left'], 'passage', 'c1'), A('map', {}, 'c2')];
  s.players[1].hand = [A('map', {}, 'k1')];
  s.players[2].hand = [A('map', {}, 'k2')];
  assert.equal(playPath(s, p0, 'c1', 1, 0, false, rng), false);
  assert.equal(playAction(s, p0, 'c2', { goalKey: '8,0' }, rng), true);
  assert.equal(s.turn, 'p1'); // action still ends the turn
});

t('break needs an unbroken tool; repair needs a broken one', () => {
  const s = mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  const p0 = s.players[0]; const p1 = s.players[1];
  p0.hand = [A('break', { tool: 'pick' }, 'b1'), A('break', { tool: 'pick' }, 'b2'), A('repair', { tools: ['pick'] }, 'r1')];
  assert.equal(playAction(s, p0, 'b1', { playerId: 'p1' }, rng), true);
  assert.deepEqual(p1.broken, ['pick']);
  // Breaking the same tool again is illegal.
  p0.hand = [A('break', { tool: 'pick' }, 'b2')];
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'b2', { playerId: 'p1' }, rng), false);
  // Repair fixes it; repairing again is illegal.
  p0.hand = [A('repair', { tools: ['pick'] }, 'r1')];
  assert.equal(playAction(s, p0, 'r1', { playerId: 'p1' }, rng), true);
  assert.deepEqual(p1.broken, []);
  p0.hand = [A('repair', { tools: ['pick'] }, 'r2')];
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'r2', { playerId: 'p1' }, rng), false);
});

t('break cannot target yourself; repair can', () => {
  const s = mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  const p0 = s.players[0]; const p1 = s.players[1];
  s.deck = [A('map', {}, 'd1')]; // keep the round alive after the successful break draws
  p0.hand = [A('break', { tool: 'pick' }, 'b1')];
  assert.equal(playAction(s, p0, 'b1', { playerId: 'p0' }, rng), false);
  assert.deepEqual(p0.broken, []);
  assert.equal(p0.hand.length, 1); // illegal move keeps the card
  assert.equal(s.turn, 'p0');
  // Breaking someone else still works, and repairing yourself works.
  assert.equal(playAction(s, p0, 'b1', { playerId: 'p1' }, rng), true);
  assert.deepEqual(p1.broken, ['pick']);
  p0.broken = ['lamp'];
  p0.hand = [A('repair', { tools: ['lamp'] }, 'r1')];
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'r1', { playerId: 'p0' }, rng), true);
  assert.deepEqual(p0.broken, []);
});

t('double repair fixes ONE tool; caller picks when both are broken', () => {
  const s = mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]);
  const p0 = s.players[0]; const p1 = s.players[1];
  p1.broken = ['pick', 'lamp'];
  p0.hand = [A('repair', { tools: ['pick', 'lamp'] }, 'rd')];
  s.players[1].hand = [A('map', {}, 'k1')];
  s.players[2].hand = [A('map', {}, 'k2')];
  s.deck = [A('map', {}, 'd1'), A('map', {}, 'd2')];
  // No tool named → illegal (ambiguous).
  assert.equal(playAction(s, p0, 'rd', { playerId: 'p1' }, rng), false);
  assert.equal(playAction(s, p0, 'rd', { playerId: 'p1', tool: 'lamp' }, rng), true);
  assert.deepEqual(p1.broken, ['pick']);
  // With only one broken, the double repair fixes it without naming.
  p0.hand = [A('repair', { tools: ['pick', 'lamp'] }, 'rd2')];
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'rd2', { playerId: 'p1' }, rng), true);
  assert.deepEqual(p1.broken, []);
});

t('map peeks one face-down goal privately; revealed goals cannot be mapped', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const p0 = s.players[0];
  p0.hand = [A('map', {}, 'm1'), A('map', {}, 'm2')];
  assert.equal(playAction(s, p0, 'm1', { goalKey: '8,0' }, rng), true);
  assert.equal(s.seenGoals['p0']['8,0'], 'gold');
  assert.equal(s.seenGoals['p1'], undefined);
  // The peek is private: public state shows nothing about it (no
  // seenGoals, no isGold on any goal).
  const pub = publicState(s);
  assert.equal('seenGoals' in pub, false);
  assert.ok(!JSON.stringify(pub.board).includes('isGold'));
  const priv = privateState(s, p0);
  assert.equal(priv.mySeenGoals['8,0'], 'gold');
  // A revealed goal cannot be mapped.
  s.board['8,0'].faceDown = false;
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'm2', { goalKey: '8,0' }, rng), false);
});

t('rockfall removes a tunnel card but never start or goals', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  layLine(s, 2);
  const p0 = s.players[0];
  p0.hand = [A('rockfall', {}, 'rf1'), A('rockfall', {}, 'rf2'), A('rockfall', {}, 'rf3')];
  assert.equal(playAction(s, p0, 'rf1', { x: 1, y: 0 }, rng), true);
  assert.equal(s.board['1,0'], undefined);
  assert.ok(s.discard.some(c => c.id === 'line-1'));
  // Start and goals are protected.
  s.turn = 'p0';
  assert.equal(playAction(s, p0, 'rf2', { x: 0, y: 0 }, rng), false);
  assert.equal(playAction(s, p0, 'rf3', { x: 8, y: 0 }, rng), false);
  // The gap can be refilled: (1,0) is available again via the start.
  assert.ok(availableCells(s).some(c => c.x === 1 && c.y === 0));
});

t('goal reveal: passage toward a face-down goal flips it; dead-end stub does not', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]), '8,2');
  layLine(s, 6);
  const p0 = s.players[0];
  // Middle goal (8,0) is rock here; gold is at the top (8,2).
  p0.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.players[1].hand = [A('map', {}, 'k1')];
  s.players[2].hand = [A('map', {}, 'k2')];
  assert.equal(playPath(s, p0, 'fin', 7, 0, false, rng), true);
  assert.equal(s.board['8,0'].faceDown, false);
  assert.equal(s.board['8,0'].isGold, false);
  assert.equal(s.phase, 'playing'); // rock: the round goes on
  // A dead-end stub toward a goal reveals nothing: route the network up
  // to (7,1), then place a dead-end at (7,2) with its stub toward the
  // top goal (dead-end [top,left] rotated 180° = [bottom,right]).
  const s2 = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]), '8,2');
  s2.board['0,1'] = { x: 0, y: 1, kind: 'tunnel', card: P(['top', 'right', 'bottom'], 'passage', 't'), rotated: false };
  for (let x = 1; x <= 6; x++) s2.board[keyOf(x, 1)] = { x, y: 1, kind: 'tunnel', card: P(['right', 'left'], 'passage', `r${x}`), rotated: false };
  s2.board['7,1'] = { x: 7, y: 1, kind: 'tunnel', card: P(['top', 'left'], 'passage', 'c'), rotated: false };
  assert.ok(availableCells(s2).some(c => c.x === 7 && c.y === 2));
  const p2 = s2.players[0];
  p2.hand = [P(['top', 'left'], 'deadend', 'stub')];
  s2.players[1].hand = [A('map', {}, 'k1')];
  s2.players[2].hand = [A('map', {}, 'k2')];
  s2.turn = 'p0';
  assert.equal(playPath(s2, p2, 'stub', 7, 2, true, rng), true);
  assert.equal(s2.board['8,2'].faceDown, true); // still hidden
  assert.equal(s2.phase, 'playing');
});

t('revealed rock goal rotates 180° so its paths line up', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]), '8,2');
  // Rock goal at (8,0) has edges [top,right]; the line reaches it from
  // the LEFT, so it must rotate to [bottom,left] to connect.
  layLine(s, 6);
  const p0 = s.players[0];
  p0.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.players[1].hand = [A('map', {}, 'k1')];
  s.players[2].hand = [A('map', {}, 'k2')];
  playPath(s, p0, 'fin', 7, 0, false, rng);
  const g = s.board['8,0'];
  assert.equal(g.faceDown, false);
  assert.equal(g.rotated, true);
  // After rotation its effective edges include the left side (toward the line).
  assert.ok(g.goalEdges && ['top', 'right'].join() === g.goalEdges.join());
});

t('gold found: round ends at once, miners pick counter-clockwise', () => {
  const s = withGoals(mk([
    mkPlayer('p0', 'miner'), mkPlayer('p1', 'saboteur'), mkPlayer('p2', 'miner'), mkPlayer('p3', 'miner'),
  ]), '8,0');
  layLine(s, 6);
  s.goldDeck = [
    { id: 'g1', value: 3 }, { id: 'g2', value: 2 }, { id: 'g3', value: 1 },
    { id: 'g4', value: 1 }, { id: 'g5', value: 1 },
  ];
  const p0 = s.players[0];
  p0.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.turn = 'p0';
  assert.equal(playPath(s, p0, 'fin', 7, 0, false, rng), true);
  assert.equal(s.phase, 'goldPick');
  assert.equal(s.roundWinner, 'miners');
  assert.equal(s.goldDeck.length, 2); // 3 drawn for 3 miners
  // Pick order: finder p0 first, then counter-clockwise (descending seats): p3, p2.
  assert.deepEqual(s.goldPick.order, ['p0', 'p3', 'p2']);
  assert.equal(goldPickCurrent(s).id, 'p0');
  // Only the current picker sees the cards — face-down (ids only, no values).
  const seen = privateState(s, p0).goldPickCards;
  assert.equal(seen.length, 3);
  assert.ok(seen.every(c => typeof c.id === 'string' && !('value' in c)));
  assert.equal(privateState(s, s.players[2]).goldPickCards, null);
  assert.equal(pickGold(s, p0, 'g1', rng), true);
  assert.equal(nuggets(p0), 3);
  assert.equal(goldPickCurrent(s).id, 'p3');
  assert.equal(pickGold(s, s.players[3], 'g2', rng), true);
  assert.equal(pickGold(s, s.players[2], 'g3', rng), true);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.lastRound.winner, 'miners');
  assert.deepEqual(s.lastRound.goldCounts, { p0: 1, p3: 1, p2: 1 });
  // Roles are revealed at round end.
  assert.equal(publicState(s).players[1].role, 'saboteur');
});

t('gold found by a saboteur: first miner counter-clockwise picks first', () => {
  const s = withGoals(mk([
    mkPlayer('p0', 'miner'), mkPlayer('p1', 'saboteur'), mkPlayer('p2', 'miner'), mkPlayer('p3', 'miner'),
  ]), '8,0');
  layLine(s, 6);
  s.goldDeck = [{ id: 'g1', value: 1 }, { id: 'g2', value: 1 }, { id: 'g3', value: 1 }];
  const p1 = s.players[1];
  p1.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.turn = 'p1';
  playPath(s, p1, 'fin', 7, 0, false, rng);
  // Counter-clockwise from p1 (seat 1) is p0 — the first miner that way.
  assert.deepEqual(s.goldPick.order, ['p0', 'p3', 'p2']);
  assert.equal(goldPickCurrent(s).id, 'p0');
});

t('gold pick timeout picks a random remaining card; empty hand skips', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]), '8,0');
  layLine(s, 6);
  s.goldDeck = [{ id: 'g1', value: 2 }, { id: 'g2', value: 1 }];
  const p0 = s.players[0];
  p0.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.turn = 'p0';
  playPath(s, p0, 'fin', 7, 0, false, rng);
  assert.equal(s.phase, 'goldPick');
  autoPickGold(s, rng); // p0 takes one (rng 0.5 → second card)
  assert.equal(s.goldPick.idx, 1);
  autoPickGold(s, rng); // p1 takes the last one → round ends
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.lastRound.goldCounts['p0'], 1);
  assert.equal(s.lastRound.goldCounts['p1'], 1);
});

t('exhaustion: deck out + all hands empty ends the round, saboteurs win', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'saboteur'), mkPlayer('p2', 'miner')]));
  const p0 = s.players[0];
  p0.hand = [A('map', {}, 'only')];
  s.players[1].hand = [];
  s.players[2].hand = [];
  s.deck = [];
  s.turn = 'p0';
  assert.equal(discardCard(s, p0, 'only', rng), true);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.roundWinner, 'saboteurs');
  // 1 saboteur → 4 nuggets of gold.
  assert.equal(nuggets(s.players[1]), 4);
  assert.equal(s.lastRound.goldCounts['p1'], s.players[1].gold.length);
});

t('saboteur payout chart: 1→4, 2→3, 3→3, 4→2; no saboteur → nobody scores', () => {
  assert.equal(saboteurPayout(1), 4);
  assert.equal(saboteurPayout(2), 3);
  assert.equal(saboteurPayout(3), 3);
  assert.equal(saboteurPayout(4), 2);
  assert.equal(saboteurPayout(0), 0);
  // No saboteur in the round: endRoundSaboteurs hands out nothing.
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'miner')]));
  endRoundSaboteurs(s, rng);
  assert.equal(s.players.every(p => p.gold.length === 0), true);
  assert.equal(s.roundWinner, 'saboteurs');
});

t('drawGoldToValue hits the exact total and never invents cards', () => {
  const deck = [
    { id: 'a', value: 3 }, { id: 'b', value: 3 }, { id: 'c', value: 1 }, { id: 'd', value: 2 },
  ];
  const got = drawGoldToValue(deck, 4);
  assert.equal(got.reduce((x, c) => x + c.value, 0), 4);
  assert.equal(got.length, 2); // 3 + 1
  assert.equal(deck.length, 2); // the skipped 3 and the 2 stay
  // Impossible exact total: falls back to top-draw until >= target.
  const deck2 = [{ id: 'x', value: 3 }];
  const got2 = drawGoldToValue(deck2, 4);
  assert.equal(got2.length, 1);
  assert.equal(deck2.length, 0);
});

t('turn timeout auto-discards a random card and passes the turn', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const p0 = s.players[0];
  p0.hand = [P(['right', 'left'], 'passage', 'c1'), A('map', {}, 'c2')];
  s.players[1].hand = [A('map', {}, 'x')];
  s.deck = [];
  autoDiscard(s, rng);
  assert.equal(p0.hand.length, 1);
  assert.equal(s.turn, 'p1');
});

t('empty-hand players are skipped; a lone card-holder keeps the turn', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const p0 = s.players[0];
  p0.hand = [A('map', {}, 'c1'), A('map', {}, 'c2')];
  s.players[1].hand = [];
  s.players[2].hand = [];
  s.deck = [];
  s.turn = 'p0';
  discardCard(s, p0, 'c1', rng);
  assert.equal(s.turn, 'p0'); // only p0 still holds cards
  discardCard(s, p0, 'c2', rng);
  assert.equal(s.phase, 'roundEnd'); // all hands empty now
});

t('advanceAfterRoundEnd deals the next round, then finishes after round 3', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2')];
  startGame(s, rng);
  // Rig round 1 to end: saboteurs win (p2 is the saboteur here).
  s.players[0].role = 'miner'; s.players[1].role = 'miner'; s.players[2].role = 'saboteur';
  s.players[0].gold = [{ id: 'g', value: 3 }];
  s.players[1].gold = [{ id: 'g2', value: 2 }];
  endRoundSaboteurs(s, rng);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'playing');
  assert.equal(s.players[0].gold.length, 1); // gold kept between rounds
  endRoundSaboteurs(s, rng);
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.round, 3);
  endRoundSaboteurs(s, rng);
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.phase, 'results');
  assert.ok(s.winners.length >= 1);
  assert.equal(advanceAfterRoundEnd(s, rng), false);
});

t('full 3-round game: miners win round 1 by gold, saboteurs win round 2 by exhaustion', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2')];
  startGame(s, rng);
  // Round 1: force roles, rig the board, connect the gold.
  s.players[0].role = 'miner'; s.players[1].role = 'miner'; s.players[2].role = 'saboteur';
  s.board = { '0,0': { x: 0, y: 0, kind: 'start' } };
  withGoals(s, '8,0');
  layLine(s, 6);
  const p0 = s.players[0];
  p0.hand = [P(['right', 'left'], 'passage', 'fin')];
  s.turn = 'p0';
  s.goldDeck = [{ id: 'g1', value: 3 }, { id: 'g2', value: 2 }, { id: 'g3', value: 1 }, { id: 'g4', value: 1 }];
  assert.equal(playPath(s, p0, 'fin', 7, 0, false, rng), true);
  assert.equal(s.phase, 'goldPick');
  pickGold(s, p0, 'g1', rng);
  pickGold(s, s.players[1], 'g2', rng);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(nuggets(p0), 3);
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.round, 2);
  // Round 2: exhaust everything.
  for (const p of s.players) p.hand = [];
  s.deck = [];
  s.players[0].hand = [A('map', {}, 'last')];
  s.turn = 'p0';
  discardCard(s, s.players[0], 'last', rng);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.roundWinner, 'saboteurs');
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.round, 3);
  // Round 3: same exhaustion → results.
  for (const p of s.players) p.hand = [];
  s.deck = [];
  s.players[1].hand = [A('map', {}, 'last3')];
  s.turn = 'p1';
  discardCard(s, s.players[1], 'last3', rng);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.phase, 'results');
  assert.ok(s.winners.includes('p0')); // p0's 3 nuggets lead
});

t('public/private secrecy: roles, gold values, map peeks stay private', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0'), mkPlayer('p1'), mkPlayer('p2')];
  startGame(s, rng);
  const p0 = s.players[0];
  p0.gold = [{ id: 'g', value: 3 }];
  s.seenGoals['p0'] = { '8,0': 'gold' };
  const pub = publicState(s);
  assert.equal(pub.players[0].role, null);
  assert.equal(pub.players[0].nuggets, null);
  assert.equal(pub.players[0].goldCount, 1);
  assert.equal(JSON.stringify(pub).includes('seenGoals'), false);
  // Face-down goals hide which one is gold.
  const goals = pub.board.filter(c => c.kind === 'goal');
  assert.ok(goals.every(g => g.faceDown && g.isGold === undefined && g.edges === undefined));
  const priv = privateState(s, p0);
  assert.equal(priv.myRole, p0.role);
  assert.equal(priv.myNuggets, 3);
  assert.equal(priv.mySeenGoals['8,0'], 'gold');
  assert.equal(privateState(s, s.players[1]).mySeenGoals['8,0'], undefined);
});

t('legalCellsForCard highlights only fitting cells', () => {
  const s = withGoals(mk([mkPlayer('p0', 'miner'), mkPlayer('p1', 'miner'), mkPlayer('p2', 'saboteur')]));
  const cells = legalCellsForCard(s, P(['right', 'left']), false).map(c => keyOf(c.x, c.y));
  assert.deepEqual(cells.sort(), ['-1,0', '1,0']);
  // Corner [top,right]: fits only where its right edge meets the start's
  // left edge ((-1,0)) or its top edge meets the start's bottom ((0,-1)).
  const corner = legalCellsForCard(s, P(['top', 'right']), false).map(c => keyOf(c.x, c.y));
  assert.deepEqual(corner.sort(), ['-1,0', '0,-1']);
});

console.log(`\n${n} tests`);
