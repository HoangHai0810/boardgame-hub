// Flip 7 engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/flip-7/logic.ts --bundle --format=esm --outfile=games/flip-7/logic.mjs
//      node tests/flip-7.logic.test.mjs   (delete games/flip-7/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, nextRound, buildDeck, copiesOf, lineScore,
  advance, needsStep, hit, stay, chooseTarget, eligibleTargets,
  autoStep, autoForDisconnected, startError, publicState, privateState,
  addBot, removeBot, MIN_PLAYERS, MAX_PLAYERS,
} from '../games/flip-7/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 20261218;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({
  id, name: id, isHost: id === 'p0', connected: true,
  numbers: [], modifiers: [], secondChance: false, status: 'active',
  deadCards: [], total: 0, roundScores: [], lastRoundScore: 0,
});
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
/** Deck rigged so cards are drawn in the listed order (pop from end). */
const rigDeck = (drawOrder) => [...drawOrder].reverse();
/** A playing state past the deal: lines/status/turn set by hand. */
const rig = (s, { deck = [], lines = [], turnId = 'p0', dealerIdx = 0 } = {}) => {
  s.phase = 'playing'; s.deck = rigDeck(deck); s.discard = [];
  s.dealerIdx = dealerIdx; s.dealQueue = []; s.pending = null;
  s.forced = null; s.deferred = null; s.resume = null; s.flip7By = null;
  s.players.forEach((p, i) => {
    const L = lines[i] ?? {};
    p.numbers = [...(L.numbers ?? [])];
    p.modifiers = [...(L.modifiers ?? [])];
    p.secondChance = !!L.secondChance;
    p.status = L.status ?? 'active';
    p.total = L.total ?? 0;
  });
  s.turnId = turnId; s.round = 1; s.winnerIds = [];
  return s;
};
/** Drive automated flips until a decision is owed or the round ends. */
const drain = (s) => { let g = 0; while (needsStep(s) && g++ < 200) advance(s, rngSeed); };

t('deck: 94 cards, twelve 12s down to one 1 and one 0, 6 modifiers, 3x3 actions', () => {
  const d = buildDeck();
  assert.equal(d.length, 94);
  const count = (c) => d.filter(x => x === c).length;
  for (let v = 0; v <= 12; v++) assert.equal(count(`n${v}`), copiesOf(v), `n${v}`);
  assert.equal(d.filter(c => c.startsWith('n')).length, 79);
  for (const m of ['m2', 'm4', 'm6', 'm8', 'm10', 'mx2']) assert.equal(count(m), 1, m);
  for (const a of ['aFreeze', 'aFlipThree', 'aSecondChance']) assert.equal(count(a), 3, a);
});

t('scoring order: sum, x2 doubles numbers only, then + modifiers (rulebook examples)', () => {
  assert.equal(lineScore([11, 5, 12], ['+4']), 32);
  assert.equal(lineScore([12, 11, 10, 3], ['x2']), 72); // 36 x2
  assert.equal(lineScore([7, 12], ['x2', '+8']), 46); // (7+12)x2+8, +8 not doubled
  assert.equal(lineScore([], ['+10']), 10); // modifier-only line scores
  assert.equal(lineScore([], ['x2']), 0); // x2 alone scores nothing
  assert.equal(lineScore([0], []), 0); // the zero is a Number worth 0
});

t('startError / seats: 3-8', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(MIN_PLAYERS, 3); assert.equal(MAX_PLAYERS, 8);
});

t('initial deal: one card each starting left of dealer, then offers from the left', () => {
  const s = mk(4);
  s.phase = 'playing'; s.dealerIdx = 0; s.round = 1;
  s.deck = rigDeck(['n5', 'n6', 'n7', 'n8', 'n9']);
  s.dealQueue = ['p1', 'p2', 'p3', 'p0'];
  drain(s);
  assert.deepEqual(s.players.map(p => p.numbers), [[8], [5], [6], [7]]);
  assert.equal(s.turnId, 'p1'); // offers start left of dealer
  assert.equal(s.deck.length, 1);
});

t('action during the deal pauses it and resolves before dealing continues', () => {
  const s = mk(4);
  s.phase = 'playing'; s.dealerIdx = 0; s.round = 1;
  s.deck = rigDeck(['n10', 'aFreeze', 'n6', 'n7', 'n8']);
  s.dealQueue = ['p1', 'p2', 'p3', 'p0'];
  advance(s, rngSeed); // p1 gets 10
  advance(s, rngSeed); // p2 gets Freeze -> must choose now
  assert.equal(s.pending.action, 'freeze');
  assert.equal(s.pending.chooserId, 'p2');
  assert.equal(s.dealQueue.length, 2); // deal paused
  assert.ok(chooseTarget(s, byId(s, 'p2'), 'p1'));
  assert.equal(byId(s, 'p1').status, 'frozen'); // banks the 10
  drain(s);
  assert.deepEqual(byId(s, 'p3').numbers, [6]);
  assert.deepEqual(byId(s, 'p0').numbers, [7]);
  assert.equal(s.turnId, 'p2'); // p1 frozen, offer passes to next active
});

t('hit/stay: stay needs a card in front; duplicate busts for 0 incl. modifiers', () => {
  const s = rig(mk(3), {
    deck: ['n5', 'n9'],
    lines: [{}, { numbers: [5], modifiers: ['+10'] }, { numbers: [3] }],
    turnId: 'p0',
  });
  assert.ok(!stay(s, byId(s, 'p0'))); // no card yet
  assert.ok(hit(s, byId(s, 'p0'), rngSeed)); // draws 5, safe
  assert.deepEqual(byId(s, 'p0').numbers, [5]);
  assert.equal(s.turnId, 'p1');
  assert.ok(hit(s, byId(s, 'p1'), rngSeed)); // draws 9... wait deck next is n9, safe
  assert.equal(byId(s, 'p1').status, 'active');
  const bust = rig(mk(3), {
    deck: ['n5'],
    lines: [{ numbers: [5], modifiers: ['+10', 'x2'] }, { numbers: [3] }, { numbers: [4] }],
    turnId: 'p0',
  });
  assert.ok(hit(bust, byId(bust, 'p0'), rngSeed));
  assert.equal(byId(bust, 'p0').status, 'busted');
  assert.equal(publicState(bust).players[0].lineScore, 0);
  assert.equal(bust.turnId, 'p1');
});

t('second chance: duplicate discarded with it, no replacement, turn passes', () => {
  const s = rig(mk(3), {
    deck: ['n5', 'n12'],
    lines: [{ numbers: [5], secondChance: true }, { numbers: [3] }, { numbers: [4] }],
    turnId: 'p0',
  });
  assert.ok(hit(s, byId(s, 'p0'), rngSeed));
  assert.equal(byId(s, 'p0').status, 'active');
  assert.equal(byId(s, 'p0').secondChance, false);
  assert.deepEqual(byId(s, 'p0').numbers, [5]); // no replacement card
  assert.equal(s.turnId, 'p1');
  assert.ok(s.discard.includes('aSecondChance') && s.discard.includes('n5'));
});

t('flip 7: seventh different number ends round at once, +15, actives still score', () => {
  const s = rig(mk(3), {
    deck: ['n0'],
    lines: [
      { numbers: [1, 2, 3, 4, 5, 6] },
      { numbers: [12], modifiers: ['+2'] },
      { numbers: [9], status: 'stayed' },
    ],
    turnId: 'p0',
  });
  assert.ok(hit(s, byId(s, 'p0'), rngSeed)); // the 0 completes seven
  assert.equal(s.flip7By, 'p0');
  assert.equal(s.phase, 'roundEnd'); // nobody near 200
  assert.equal(byId(s, 'p0').lastRoundScore, 1 + 2 + 3 + 4 + 5 + 6 + 0 + 15);
  assert.equal(byId(s, 'p1').lastRoundScore, 14); // active line scores
  assert.equal(byId(s, 'p2').lastRoundScore, 9);
});

t('freeze: banks receiver, active only, self when the only active player', () => {
  const s = rig(mk(3), {
    deck: ['aFreeze'],
    lines: [{ numbers: [8] }, { numbers: [11] }, { numbers: [2], status: 'stayed' }],
    turnId: 'p0',
  });
  assert.ok(hit(s, byId(s, 'p0'), rngSeed));
  assert.equal(s.pending.action, 'freeze');
  assert.deepEqual(eligibleTargets(s).map(p => p.id), ['p0', 'p1']); // p2 stayed
  assert.ok(!chooseTarget(s, byId(s, 'p0'), 'p2'));
  assert.ok(chooseTarget(s, byId(s, 'p0'), 'p1'));
  assert.equal(byId(s, 'p1').status, 'frozen');
  assert.equal(s.turnId, 'p0'); // only active left, offered again
  const alone = rig(mk(3), {
    deck: ['aFreeze'],
    lines: [{ numbers: [8] }, { numbers: [11], status: 'busted' }, { numbers: [2], status: 'stayed' }],
    turnId: 'p0',
  });
  hit(alone, byId(alone, 'p0'), rngSeed);
  assert.deepEqual(eligibleTargets(alone).map(p => p.id), ['p0']);
  assert.ok(chooseTarget(alone, byId(alone, 'p0'), 'p0'));
  assert.equal(alone.phase, 'roundEnd'); // no active players left
  assert.equal(byId(alone, 'p0').lastRoundScore, 8); // frozen banks
});

t('flip three: three cards one at a time, modifiers count, stop on bust', () => {
  const s = rig(mk(3), {
    deck: ['aFlipThree', 'n4', 'm6', 'n4', 'n12'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  hit(s, byId(s, 'p0'), rngSeed);
  assert.ok(chooseTarget(s, byId(s, 'p0'), 'p1'));
  assert.equal(s.forced.remaining, 3);
  advance(s, rngSeed); // n4 duplicates p1's 4 -> bust, sequence stops
  assert.equal(byId(s, 'p1').status, 'busted');
  assert.equal(s.forced, null);
  assert.equal(s.deck.length, 3); // m6/n4/n12 never flipped
  assert.equal(s.turnId, 'p2');
});

t('flip three: revealed freeze is held until after the three, then chooser assigns', () => {
  const s = rig(mk(3), {
    deck: ['aFlipThree', 'aFreeze', 'n3', 'm4', 'n12'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  hit(s, byId(s, 'p0'), rngSeed);
  chooseTarget(s, byId(s, 'p0'), 'p1');
  advance(s, rngSeed); // Freeze revealed -> held, not resolved
  assert.equal(s.pending, null);
  assert.equal(byId(s, 'p0').status, 'active');
  advance(s, rngSeed); // n3
  advance(s, rngSeed); // +4, third card
  assert.deepEqual(byId(s, 'p1').numbers, [4, 3]);
  assert.deepEqual(byId(s, 'p1').modifiers, ['+4']);
  assert.equal(s.pending.action, 'freeze');
  assert.equal(s.pending.chooserId, 'p1'); // receiver assigns it
  assert.ok(chooseTarget(s, byId(s, 'p1'), 'p0'));
  assert.equal(byId(s, 'p0').status, 'frozen');
  assert.equal(s.turnId, 'p1'); // offer resumes after the drawer p0
});

t('flip three: held actions die when the receiver busts; second chance inside saves', () => {
  const s = rig(mk(3), {
    deck: ['aFlipThree', 'aFreeze', 'n4', 'n9'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  hit(s, byId(s, 'p0'), rngSeed);
  chooseTarget(s, byId(s, 'p0'), 'p1');
  advance(s, rngSeed); // held Freeze
  advance(s, rngSeed); // n4 busts p1
  assert.equal(byId(s, 'p1').status, 'busted');
  assert.equal(s.pending, null); // held Freeze never resolves
  assert.ok(s.discard.includes('aFreeze'));
  const saved = rig(mk(3), {
    deck: ['aFlipThree', 'aSecondChance', 'n4', 'n9', 'n12'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  hit(saved, byId(saved, 'p0'), rngSeed);
  chooseTarget(saved, byId(saved, 'p0'), 'p1');
  advance(saved, rngSeed); // Second Chance kept at once
  assert.equal(byId(saved, 'p1').secondChance, true);
  advance(saved, rngSeed); // n4 duplicate -> saved by it
  assert.equal(byId(saved, 'p1').status, 'active');
  assert.equal(byId(saved, 'p1').secondChance, false);
  advance(saved, rngSeed); // n9, third card
  assert.deepEqual(byId(saved, 'p1').numbers, [4, 9]);
});

t('second chance: extra must be given to another active without one, or discarded', () => {
  const s = rig(mk(3), {
    deck: ['aSecondChance'],
    lines: [{ numbers: [8], secondChance: true }, { numbers: [4] }, { numbers: [2], secondChance: true }],
    turnId: 'p0',
  });
  hit(s, byId(s, 'p0'), rngSeed);
  assert.equal(s.pending.action, 'secondChance');
  assert.deepEqual(eligibleTargets(s).map(p => p.id), ['p1']);
  assert.ok(chooseTarget(s, byId(s, 'p0'), 'p1'));
  assert.equal(byId(s, 'p1').secondChance, true);
  assert.equal(s.turnId, 'p1');
  const nobody = rig(mk(3), {
    deck: ['aSecondChance'],
    lines: [
      { numbers: [8], secondChance: true },
      { numbers: [4], secondChance: true },
      { numbers: [2], status: 'stayed' },
    ],
    turnId: 'p0',
  });
  hit(nobody, byId(nobody, 'p0'), rngSeed);
  assert.equal(nobody.pending, null); // discarded automatically
  assert.ok(nobody.discard.includes('aSecondChance'));
  assert.equal(nobody.turnId, 'p1');
});

t('round end: all stayed/busted scores lines; 200+ unique leader wins, tie plays on', () => {
  const win = rig(mk(3), {
    lines: [
      { numbers: [12, 11], modifiers: ['x2'], total: 170 },
      { numbers: [9], total: 190 },
      { numbers: [3], status: 'busted', total: 50 },
    ],
    turnId: 'p0',
  });
  assert.ok(stay(win, byId(win, 'p0')));
  assert.equal(win.turnId, 'p1');
  assert.ok(stay(win, byId(win, 'p1')));
  assert.equal(win.phase, 'results');
  assert.equal(byId(win, 'p0').total, 170 + 46);
  assert.deepEqual(win.winnerIds, ['p0']); // 216 beats 199, both past 200
  const tie = rig(mk(3), {
    lines: [
      { numbers: [10], total: 195 },
      { numbers: [10], total: 195 },
      { numbers: [3], status: 'busted', total: 50 },
    ],
    turnId: 'p0',
  });
  stay(tie, byId(tie, 'p0'));
  stay(tie, byId(tie, 'p1'));
  assert.equal(tie.phase, 'roundEnd'); // tied at 205: another round
  assert.ok(nextRound(tie));
  assert.equal(tie.round, 2);
});

t('deck persists across rounds: set aside, dealer rotates, reshuffle only when out', () => {
  const s = mk(3);
  startGame(s, rngSeed);
  drain(s);
  // Force the round to end with everyone staying (give cards if needed).
  let guard = 0;
  while (s.phase === 'playing' && guard++ < 100) {
    if (needsStep(s)) { advance(s, rngSeed); continue; }
    const p = byId(s, s.turnId);
    if (s.pending) { chooseTarget(s, p, eligibleTargets(s)[0].id); continue; }
    if (p.numbers.length || p.modifiers.length || p.secondChance) stay(s, p);
    else hit(s, p, rngSeed);
  }
  assert.equal(s.phase, 'roundEnd');
  const deckBefore = [...s.deck];
  const dealerBefore = s.dealerIdx;
  assert.ok(nextRound(s));
  assert.equal(s.dealerIdx, (dealerBefore + 1) % 3);
  assert.deepEqual(s.deck, deckBefore); // remaining deck passed, not reshuffled
  assert.ok(s.discard.length > 0); // last round's cards set aside
  // Mid-round reshuffle: deck out, discard becomes deck, lines stay.
  const mid = rig(mk(3), {
    deck: [],
    lines: [{ numbers: [5] }, { numbers: [6], status: 'busted' }, { numbers: [7] }],
    turnId: 'p0',
  });
  mid.discard = ['n9', 'n10', 'n11'];
  assert.ok(hit(mid, byId(mid, 'p0'), rngSeed));
  assert.equal(byId(mid, 'p0').numbers.length, 2);
  assert.deepEqual(byId(mid, 'p1').numbers, [6]); // busted line untouched
  assert.equal(mid.discard.length, 0);
});

t('autoStep defaults: stay with a card, forced hit without, freeze the leader', () => {
  const s = rig(mk(3), {
    deck: ['n9'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  autoStep(s, rngSeed);
  assert.equal(byId(s, 'p0').status, 'stayed');
  const cardless = rig(mk(3), {
    deck: ['n9'],
    lines: [{}, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  autoStep(cardless, rngSeed);
  assert.deepEqual(byId(cardless, 'p0').numbers, [9]);
  const freeze = rig(mk(3), {
    deck: ['aFreeze'],
    lines: [{ numbers: [3] }, { numbers: [12, 11] }, { numbers: [2] }],
    turnId: 'p0',
  });
  hit(freeze, byId(freeze, 'p0'), rngSeed);
  autoStep(freeze, rngSeed);
  assert.equal(byId(freeze, 'p1').status, 'frozen'); // biggest line frozen
  const disc = rig(mk(3), {
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2] }],
    turnId: 'p0',
  });
  assert.ok(!autoForDisconnected(disc, byId(disc, 'p0')));
  byId(disc, 'p0').connected = false;
  assert.ok(autoForDisconnected(disc, byId(disc, 'p0')));
  assert.equal(byId(disc, 'p0').status, 'stayed');
});

t('publicState: deck/discard counts only, pending carries eligible targets', () => {
  const s = mk(4);
  startGame(s, rngSeed);
  const pub = publicState(s);
  assert.equal(pub.deckCount + pub.discardCount, 94); // nothing dealt yet
  assert.ok(!('deck' in pub) && !JSON.stringify(pub).includes('"deck":'));
  const rigged = rig(mk(3), {
    deck: ['aFreeze'],
    lines: [{ numbers: [8] }, { numbers: [4] }, { numbers: [2], status: 'stayed' }],
    turnId: 'p0',
  });
  hit(rigged, byId(rigged, 'p0'), rngSeed);
  const pub2 = publicState(rigged);
  assert.equal(pub2.pending.action, 'freeze');
  assert.deepEqual(pub2.pending.eligibleIds, ['p0', 'p1']);
  assert.equal(privateState(rigged, byId(rigged, 'p0')).mustChoose, true);
  assert.equal(privateState(rigged, byId(rigged, 'p1')).canHit, false);
});

t('full random games finish at every seat count, totals consistent', () => {
  for (const nP of [3, 4, 5, 6, 8]) {
    const s = mk(nP);
    s.config.target = 100;
    startGame(s, rngSeed);
    let guard = 0;
    while (s.phase !== 'results' && guard++ < 20000) {
      if (s.phase === 'roundEnd') { nextRound(s); continue; }
      if (needsStep(s)) { advance(s, rngSeed); continue; }
      const p = byId(s, s.turnId);
      if (!p) break;
      if (s.pending) {
        const targets = eligibleTargets(s);
        chooseTarget(s, p, targets[Math.floor(rngSeed() * targets.length)].id);
      } else if ((p.numbers.length || p.modifiers.length || p.secondChance) && rngSeed() < 0.45) {
        stay(s, p);
      } else {
        hit(s, p, rngSeed);
      }
    }
    assert.equal(s.phase, 'results', `${nP}p guard=${guard}`);
    assert.equal(s.winnerIds.length, 1);
    const winner = byId(s, s.winnerIds[0]);
    assert.ok(winner.total >= 100);
    assert.ok(s.players.every(p => p.total <= winner.total));
    for (const p of s.players) {
      assert.equal(p.total, p.roundScores.reduce((a, b) => a + b, 0));
    }
    // Card conservation: deck + discard + lines = 94.
    drain(s);
    const inLines = s.players.reduce((sum, p) =>
      sum + p.numbers.length + p.modifiers.length + (p.secondChance ? 1 : 0) + p.deadCards.length, 0);
    assert.equal(s.deck.length + s.discard.length + inLines, 94, `${nP}p conservation`);
  }
});

t('bots: add up to 8 seats, remove only bots', () => {
  const s = mk(1);
  for (let i = 0; i < 9; i++) addBot(s, rngSeed);
  assert.equal(s.players.length, 8);
  const bot = s.players.find(p => p.isBot);
  assert.ok(removeBot(s, bot.id));
  assert.ok(!removeBot(s, 'p0'));
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
