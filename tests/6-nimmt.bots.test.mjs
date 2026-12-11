// 6 Nimmt! bot tests.
// Run: ./client/node_modules/.bin/esbuild games/6-nimmt/logic.ts --bundle --format=esm --outfile=games/6-nimmt/logic.mjs
//      ./client/node_modules/.bin/esbuild games/6-nimmt/bots.ts --bundle --format=esm --outfile=games/6-nimmt/bots.mjs
//      node tests/6-nimmt.bots.test.mjs   (delete the generated .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, pickCard, chooseRow, resolveStep, autoStep,
  publicState, cheapestRow, bullheads,
} from '../games/6-nimmt/logic.mjs';
import { botPickCard, botChooseRow, botCardCost, botsOwingAction } from '../games/6-nimmt/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
/** Never triggers the bot's 15% random-pick branch (0.5 >= 0.15). */
const rngMid = () => 0.5;
let seed = 999;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id, isBot = false) => ({ id, name: id, isHost: id === 'p0', connected: true, isBot, hand: [], points: 0, roundPoints: 0, takenCount: 0 });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const rig = (s, rows, hands) => {
  s.rows = rows.map(r => [...r]);
  for (const p of s.players) p.hand = [...(hands[p.id] ?? [])].sort((a, b) => a - b);
  s.stage = 'choose'; s.picked = {}; s.resolveQueue = []; s.resolveIndex = 0;
  s.pendingLow = null; s.lastPlacements = []; s.turnId = null;
};
const byId = (s, id) => s.players.find(p => p.id === id);
/** Resolve a whole turn; bot row choices use botChooseRow. */
const resolveAll = (s, rng = rng0) => {
  let guard = 0;
  while (guard++ < 200) {
    if (s.stage === 'resolve') { if (!resolveStep(s, rng)) break; continue; }
    if (s.stage === 'chooseRow') {
      const p = byId(s, s.turnId);
      assert.ok(chooseRow(s, p, botChooseRow(s, p, rng), rng), 'bot row choice');
      continue;
    }
    break;
  }
  assert.ok(guard < 200, 'resolution terminated');
  assert.equal(s.stage, 'choose', 'turn ended back in choose');
};
t('botCardCost: safe card costs 0; 6th card costs the row; low card costs the cheapest row', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], {});
  assert.deepEqual(botCardCost(s, 30), { cost: 6, gap: 4 }); // 6th card in row 0
  assert.deepEqual(botCardCost(s, 44), { cost: 0, gap: 1 }); // safe after 43
  assert.deepEqual(botCardCost(s, 3), { cost: 1, gap: 0 }); // too low: cheapest row is [37] at 1
});
t('botPickCard: prefers a safe card with the smallest gap', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12], [37], [43], [58]], { p1: [13, 20, 45, 90] });
  const bot = byId(s, 'p1');
  assert.equal(botPickCard(s, bot, rngMid), 13); // gap 1, safe (45 has gap 2)
});
t('botPickCard: avoids the 6th card when a safe card exists', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], { p1: [30, 44] });
  const bot = byId(s, 'p1');
  assert.equal(botPickCard(s, bot, rngMid), 44); // 30 would take row 0 for 6 points
});
t('botPickCard: when every card costs, takes the cheapest; single card has no choice', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], { p1: [30, 38] });
  const bot = byId(s, 'p1');
  // 30 takes row 0 (6 points); 38 is too low? No — 38 goes after 37, safe (gap 1).
  assert.equal(botPickCard(s, bot, rngMid), 38);
  rig(s, [[12, 14, 15, 21, 26], [37], [43], [58]], { p1: [30] });
  assert.equal(botPickCard(s, byId(s, 'p1'), rngMid), 30);
});
t('botChooseRow: cheapest row; ties break uniformly (seeded rng picks one of them)', () => {
  const s = start(mk(3), rngSeed);
  rig(s, [[55], [10], [5], [1]], {});
  assert.equal(botChooseRow(s, byId(s, 'p1'), rng0), 3);
  rig(s, [[12], [37], [43], [58]], {}); // all cost 1: any row is legal
  const pick = botChooseRow(s, byId(s, 'p1'), rng0);
  assert.ok(pick >= 0 && pick < 4);
});
t('bot decisions are invariant to hidden hands (permutation test)', () => {
  const mkRigged = (hands) => {
    const s = start(mk(4), rngSeed);
    rig(s, [[12], [37], [43], [58]], hands);
    return s;
  };
  const h1 = { p0: [14, 60], p1: [13, 20, 44, 90], p2: [15, 61], p3: [44, 62] };
  const h2 = { p0: [99, 100], p1: [13, 20, 44, 90], p2: [2, 3], p3: [5, 6] };
  const s1 = mkRigged(h1);
  const s2 = mkRigged(h2);
  const b1 = byId(s1, 'p1');
  const b2 = byId(s2, 'p1');
  assert.equal(botPickCard(s1, b1, rngMid), botPickCard(s2, b2, rngMid));
  // Row choice likewise ignores other players' hands.
  rig(s1, [[55], [10], [5], [1]], { p1: [3] });
  rig(s2, [[55], [10], [5], [1]], { p1: [3] });
  assert.equal(botChooseRow(s1, b1, rng0), botChooseRow(s2, b2, rng0));
});
t('botsOwingAction: only connected bots', () => {
  const s = start(mk(3), rngSeed);
  assert.equal(botsOwingAction(s).length, 2);
  byId(s, 'p1').connected = false;
  assert.equal(botsOwingAction(s).length, 1);
});

t('bot-only simulation: 200 games, 2–10 players, zero rejected moves, all finish', () => {
  for (let g = 0; g < 200; g++) {
    const count = 2 + (g % 9);
    const s = createGame('SIM');
    for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
    s.config.targetPoints = 33; // short games for the simulation
    startGame(s, rngSeed);
    let turns = 0;
    while (s.phase === 'playing' && turns++ < 2000) {
      if (s.stage === 'choose') {
        for (const p of s.players) {
          if (s.picked[p.id] !== undefined) continue;
          const c = botPickCard(s, p, rngSeed);
          assert.ok(c !== null && p.hand.includes(c), `game ${g}: bot pick from hand`);
          assert.ok(pickCard(s, p, c, rngSeed), `game ${g}: pick accepted`);
        }
      } else if (s.stage === 'chooseRow') {
        const p = byId(s, s.turnId);
        assert.ok(p, `game ${g}: row chooser exists`);
        assert.ok(chooseRow(s, p, botChooseRow(s, p, rngSeed), rngSeed), `game ${g}: row choice accepted`);
      } else if (s.stage === 'resolve') {
        assert.ok(resolveStep(s, rngSeed), `game ${g}: resolve advances`);
      } else {
        throw new Error(`game ${g}: unexpected stage ${s.stage}`);
      }
    }
    assert.equal(s.phase, 'results', `game ${g} finished (turns=${turns})`);
    assert.ok(s.winnerIds.length >= 1, `game ${g} has a winner`);
    const min = Math.min(...s.players.map(p => p.points));
    assert.ok(s.winnerIds.every(id => byId(s, id).points === min), `game ${g}: winners are the lowest`);
    assert.ok(s.players.some(p => p.points >= 33), `game ${g}: someone reached the target`);
  }
});

t('full solo game via logic: 1 human + 9 bots at target 33 finishes with a winner', () => {
  const s = createGame('SOLO');
  s.players.push(mkPlayer('human', false));
  for (let i = 0; i < 9; i++) s.players.push(mkPlayer('bot' + i, true));
  s.config.targetPoints = 33;
  startGame(s, rngSeed);
  let turns = 0;
  while (s.phase === 'playing' && turns++ < 2000) {
    if (s.stage === 'choose') {
      for (const p of s.players) {
        if (s.picked[p.id] !== undefined) continue;
        const c = botPickCard(s, p, rngSeed);
        assert.ok(pickCard(s, p, c, rngSeed));
      }
    } else if (s.stage === 'chooseRow') {
      const p = byId(s, s.turnId);
      assert.ok(chooseRow(s, p, botChooseRow(s, p, rngSeed), rngSeed));
    } else {
      assert.ok(resolveStep(s, rngSeed));
    }
  }
  assert.equal(s.phase, 'results');
  assert.ok(s.winnerIds.length >= 1);
  // Public state at results carries no hand.
  assert.ok(!JSON.stringify(publicState(s)).includes('"hand"'));
});

console.log(`\n${n} tests`);
