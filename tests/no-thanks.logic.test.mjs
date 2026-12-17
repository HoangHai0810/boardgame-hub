// No Thanks! engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/no-thanks/logic.ts --bundle --format=esm --outfile=games/no-thanks/logic.mjs
//      node tests/no-thanks.logic.test.mjs   (delete games/no-thanks/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, nextRound, buildDeck, chipsFor, amigoApplies,
  runsOf, cardPoints, roundScore, marginalCost,
  passCard, takeCard, autoStep, autoForDisconnected, startError,
  publicState, privateState, addBot, removeBot, MIN_PLAYERS, MAX_PLAYERS,
} from '../games/no-thanks/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
let seed = 20261217;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, chips: 0, cards: [], total: 0, roundScores: [] });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
/** Rig a playing state: exact deck (pop() takes from the end), active, pile, chips, cards, turn. */
const rig = (s, { deck = [], active = 20, pile = 0, chips = [], cards = [], turnId = 'p0' } = {}) => {
  s.phase = 'playing'; s.deck = [...deck]; s.active = active; s.pile = pile;
  s.players.forEach((p, i) => { p.chips = chips[i] ?? 11; p.cards = [...(cards[i] ?? [])]; });
  s.turnId = turnId; s.round = 1; s.winnerIds = []; s.takeLog = []; s.lastAction = null;
  return s;
};

t('deck: 33 cards, one each of 3-35', () => {
  const d = buildDeck();
  assert.equal(d.length, 33);
  assert.deepEqual(d, Array.from({ length: 33 }, (_, i) => i + 3));
});
t('chips table: 11 (3-5p), 9 (6p), 7 (7p); amigo 10 only 3-5p', () => {
  assert.deepEqual([3, 4, 5, 6, 7].map(x => chipsFor(x, 'classic')), [11, 11, 11, 9, 7]);
  assert.deepEqual([3, 4, 5, 6, 7].map(x => chipsFor(x, 'amigo')), [10, 10, 10, 9, 7]);
  assert.ok(amigoApplies(5, 'amigo') && !amigoApplies(6, 'amigo') && !amigoApplies(4, 'classic'));
});
t('scoring: runs count only their lowest (rulebook example 8,13,14,15,17 = 38)', () => {
  assert.deepEqual(runsOf([17, 8, 15, 13, 14]), [[8], [13, 14, 15], [17]]);
  assert.equal(cardPoints([8, 13, 14, 15, 17]), 38);
  assert.equal(cardPoints([8, 13, 14, 15, 16, 17]), 21); // 16 bridges the run
  assert.equal(roundScore([8, 13, 14, 15, 17], 13), 25); // rulebook: 38-13
  assert.equal(cardPoints([]), 0);
  assert.equal(roundScore([3], 11), -8); // negative scores are real
});
t('marginalCost: extend up = 0, undercut/bridge negative, naked = face', () => {
  assert.equal(marginalCost([13, 14], 15), 0);
  assert.equal(marginalCost([13, 14], 12), -1); // run now counts 12
  assert.equal(marginalCost([13, 15], 14), -15); // bridges: 28 -> 13
  assert.equal(marginalCost([13], 20), 20);
  assert.equal(marginalCost([], 35), 35);
});
t('startError: fewer than 3 players cannot start', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(MIN_PLAYERS, 3); assert.equal(MAX_PLAYERS, 7);
});
t('start: 24-card deck + active, 9 set aside, chips per table, all 33 accounted', () => {
  for (const nP of [3, 4, 5, 6, 7]) {
    const s = mk(nP); startGame(s, rngSeed);
    assert.equal(s.deck.length, 23);
    assert.ok(s.active >= 3 && s.active <= 35);
    assert.equal(new Set([...s.deck, s.active]).size, 24);
    for (const p of s.players) { assert.equal(p.chips, chipsFor(nP, 'classic')); assert.deepEqual(p.cards, []); }
    assert.ok(s.players.some(p => p.id === s.turnId));
    assert.equal(s.pile, 0);
  }
});
t('amigo variant: 10/20/30 never in play, 10 chips, still 24 cards', () => {
  for (let i = 0; i < 30; i++) {
    const s = mk(4); s.config.mode = 'amigo'; startGame(s, rngSeed);
    const inPlay = [...s.deck, s.active];
    assert.equal(inPlay.length, 24);
    for (const banned of [10, 20, 30]) assert.ok(!inPlay.includes(banned), `${banned} in play`);
    assert.equal(s.players[0].chips, 10);
  }
  const s6 = mk(6); s6.config.mode = 'amigo'; startGame(s6, rngSeed);
  assert.equal(s6.players[0].chips, 9); // falls back to classic at 6p
  assert.equal(publicState(s6).amigoActive, false);
});
t('pass: chip onto card, turn passes left, illegal at 0 chips / wrong player', () => {
  const s = rig(mk(4), { active: 28, pile: 2, chips: [5, 11, 11, 11] });
  assert.ok(!passCard(s, byId(s, 'p1'))); // not p1's turn
  assert.ok(passCard(s, byId(s, 'p0')));
  assert.equal(byId(s, 'p0').chips, 4);
  assert.equal(s.pile, 3);
  assert.equal(s.turnId, 'p1');
  assert.equal(s.lastAction.kind, 'pass');
  const broke = rig(mk(3), { active: 28, chips: [0, 5, 5] });
  assert.ok(!passCard(broke, byId(broke, 'p0'))); // must take instead
  assert.equal(broke.turnId, 'p0');
});
t('take: card + all pile chips collected, next card flips, same player decides again', () => {
  const s = rig(mk(4), { deck: [9, 14], active: 28, pile: 6, chips: [3, 11, 11, 11] });
  assert.ok(takeCard(s, byId(s, 'p0')));
  assert.deepEqual(byId(s, 'p0').cards, [28]);
  assert.equal(byId(s, 'p0').chips, 9);
  assert.equal(s.pile, 0);
  assert.equal(s.active, 14); // popped from deck end
  assert.equal(s.turnId, 'p0'); // continues
  assert.equal(s.takeLog.length, 1);
  assert.deepEqual([s.takeLog[0].card, s.takeLog[0].chips], [28, 6]);
});
t('taking the last card ends the round and scores everyone', () => {
  const s = rig(mk(3), { deck: [], active: 30, pile: 4, chips: [2, 11, 11], cards: [[13, 14], [8], []] });
  s.config.rounds = 1;
  assert.ok(takeCard(s, byId(s, 'p0')));
  assert.equal(s.phase, 'results');
  assert.equal(s.active, null);
  // p0: 13 + 30 - (2+4) = 37; p1: 8-11 = -3; p2: 0-11 = -11 -> p2 wins
  assert.deepEqual(s.players.map(p => p.total), [37, -3, -11]);
  assert.deepEqual(s.winnerIds, ['p2']);
});
t('multi-round: roundEnd, starter rotates, totals accumulate, tie shares win', () => {
  const s = mk(3); s.config.rounds = 2; startGame(s, rngSeed);
  const starter1 = s.turnId;
  // Force round 1 to end: rig a last-card take by whoever's turn it is.
  s.deck = []; s.active = 35; s.pile = 0;
  const taker = byId(s, s.turnId);
  takeCard(s, taker);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.players[0].roundScores.length, 1);
  assert.ok(nextRound(s, rngSeed));
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'playing');
  assert.notEqual(s.turnId, starter1); // rotated left
  assert.equal(s.deck.length, 23);
  for (const p of s.players) assert.equal(p.chips, 11); // fresh chips
  // End round 2 with everyone tied by construction.
  s.deck = []; s.active = 3; s.pile = 0;
  s.players.forEach(p => { p.cards = []; p.chips = 11; p.total = 0; });
  byId(s, s.turnId).chips = 8; // taker: 3-8 = -5; others -11... adjust:
  s.players.forEach(p => { if (p.id !== s.turnId) p.chips = 5; }); // others: -5 too
  takeCard(s, byId(s, s.turnId));
  assert.equal(s.phase, 'results');
  assert.equal(s.winnerIds.length, 3); // three-way tie shares the win
});
t('autoStep: pays a chip if able, forced take at 0 chips', () => {
  const s = rig(mk(3), { deck: [9], active: 28, chips: [4, 11, 11] });
  autoStep(s);
  assert.equal(s.pile, 1); assert.equal(s.turnId, 'p1');
  const broke = rig(mk(3), { deck: [9], active: 28, pile: 5, chips: [0, 11, 11] });
  autoStep(broke);
  assert.deepEqual(byId(broke, 'p0').cards, [28]);
  assert.equal(byId(broke, 'p0').chips, 5);
});
t('autoForDisconnected: only the disconnected turn player is auto-played', () => {
  const s = rig(mk(3), { deck: [9], active: 28, chips: [4, 11, 11] });
  assert.ok(!autoForDisconnected(s, byId(s, 'p0'))); // still connected
  byId(s, 'p0').connected = false;
  assert.ok(autoForDisconnected(s, byId(s, 'p0')));
  assert.equal(s.turnId, 'p1');
});
t('publicState hides chips/deck/set-aside mid-round, reveals chips at round end', () => {
  const s = mk(4); startGame(s, rngSeed);
  const pub = publicState(s);
  assert.ok(pub.players.every(p => p.chips === null));
  assert.equal(pub.deckCount, 23);
  assert.ok(!('deck' in pub));
  const json = JSON.stringify(pub);
  assert.ok(!json.includes('"deck":'));
  s.phase = 'roundEnd';
  assert.ok(publicState(s).players.every(p => typeof p.chips === 'number'));
  const priv = privateState(s, s.players[0]);
  assert.equal(priv.chips, s.players[0].chips);
});
t('full random game finishes at every seat count, 24 cards taken, chips conserved', () => {
  for (const nP of [3, 4, 5, 6, 7]) {
    for (const rounds of [1, 4]) {
      const s = mk(nP); s.config.rounds = rounds; startGame(s, rngSeed);
      let guard = 0;
      while (s.phase !== 'results' && guard++ < 10000) {
        if (s.phase === 'roundEnd') { nextRound(s, rngSeed); continue; }
        const p = byId(s, s.turnId);
        if (p.chips > 0 && rngSeed() < 0.7) passCard(s, p); else takeCard(s, p);
      }
      assert.equal(s.phase, 'results', `${nP}p ${rounds}r`);
      assert.equal(s.takeLog.length, 24 * rounds);
      assert.ok(s.winnerIds.length >= 1);
      const best = Math.min(...s.players.map(p => p.total));
      assert.ok(s.winnerIds.every(id => byId(s, id).total === best));
    }
  }
});
t('bots: add up to 7 seats, remove only bots', () => {
  const s = mk(1);
  for (let i = 0; i < 8; i++) addBot(s, rngSeed);
  assert.equal(s.players.length, 7);
  const bot = s.players.find(p => p.isBot);
  assert.ok(removeBot(s, bot.id));
  assert.ok(!removeBot(s, 'p0'));
});

console.log(`\n${n} tests, exitCode=${process.exitCode ?? 0}`);
