// Cockroach Poker logic tests.
// Run: ./client/node_modules/.bin/esbuild games/cockroach-poker/logic.ts --bundle --format=esm --outfile=games/cockroach-poker/logic.mjs
//      node tests/cockroach-poker.logic.test.mjs   (delete the .mjs file afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, startError, offer, judge, peek, passOn,
  unseenPlayers, displayCount, publicState, privateState,
  CREATURES,
} from '../games/cockroach-poker/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], display: [] });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const setHand = (s, id, kinds) => {
  const p = s.players.find(x => x.id === id);
  p.hand = kinds.map((k, i) => ({ id: `${id}-${k}-${i}`, kind: k }));
};
const setDisplay = (s, id, kinds) => {
  const p = s.players.find(x => x.id === id);
  p.display = kinds.map((k, i) => ({ id: `${id}-d-${k}-${i}`, kind: k }));
};
const cardOf = (p, kind) => p.hand.find(c => c.kind === kind);
const turnPlayer = (s) => s.players.find(p => p.id === s.turnId);
const doOffer = (s, kind, targetId, claim) => {
  const p = turnPlayer(s);
  const card = cardOf(p, kind);
  assert.ok(card, `${p.id} has a ${kind}`);
  assert.ok(offer(s, p, card.id, targetId, claim ?? kind));
  return p;
};

// ---- setup / deal ----
t('deck: 64 cards, 8 of each creature, all dealt at 6 players', () => {
  const s = start(mk(6));
  const all = s.players.flatMap(p => p.hand);
  assert.equal(all.length, 64);
  for (const k of CREATURES) assert.equal(all.filter(c => c.kind === k).length, 8, `8 × ${k}`);
  assert.equal(new Set(all.map(c => c.id)).size, 64, 'all ids unique');
});
t('2-player variant: 10 cards set aside unseen, 27 each', () => {
  const s = start(mk(2));
  assert.equal(s.setAside.length, 10);
  assert.deepEqual(s.players.map(p => p.hand.length).sort((a, b) => a - b), [27, 27]);
  const handIds = new Set(s.players.flatMap(p => p.hand.map(c => c.id)));
  for (const c of s.setAside) assert.ok(!handIds.has(c.id), 'set-aside card is not in a hand');
});
t('3 players deal 22/21/21', () => {
  const s = start(mk(3));
  assert.deepEqual(s.players.map(p => p.hand.length).sort((a, b) => b - a), [22, 21, 21]);
});
t('4 players deal 16 each', () => {
  const s = start(mk(4));
  assert.deepEqual(s.players.map(p => p.hand.length), [16, 16, 16, 16]);
});
t('5 players deal 13/13/13/13/12', () => {
  const s = start(mk(5));
  assert.deepEqual(s.players.map(p => p.hand.length).sort((a, b) => b - a), [13, 13, 13, 13, 12]);
});
t('6 players deal 11/11/11/11/10/10', () => {
  const s = start(mk(6));
  assert.deepEqual(s.players.map(p => p.hand.length).sort((a, b) => b - a), [11, 11, 11, 11, 10, 10]);
});
t('startError: 1 player cannot start, 2 can', () => {
  assert.equal(startError(mk(1)), 'needPlayers');
  assert.equal(startError(mk(2)), null);
});

// ---- offer ----
t('offer: card moves to transit, stage decide, turn to recipient', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  const before = s.players[0].hand.length;
  assert.ok(offer(s, s.players[0], cardOf(s.players[0], 'cockroach').id, 'p1', 'fly'));
  assert.equal(s.players[0].hand.length, before - 1);
  assert.equal(s.stage, 'decide');
  assert.equal(s.turnId, 'p1');
  assert.equal(s.current.claim, 'fly');
  assert.equal(s.current.card.kind, 'cockroach');
  assert.deepEqual(s.current.seenBy, ['p0']);
});
t('offer rejects: wrong turn, self-target, foreign card, bad claim, wrong stage', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  const p0 = s.players[0], p1 = s.players[1];
  assert.equal(offer(s, p1, cardOf(p0, 'cockroach').id, 'p2', 'fly'), false, 'not your turn');
  assert.equal(offer(s, p0, cardOf(p0, 'cockroach').id, 'p0', 'fly'), false, 'self target');
  assert.equal(offer(s, p0, 'no-such-card', 'p1', 'fly'), false, 'foreign card');
  assert.equal(offer(s, p0, cardOf(p0, 'cockroach').id, 'p1', 'dragon'), false, 'bad claim');
  assert.ok(offer(s, p0, cardOf(p0, 'cockroach').id, 'p1', 'fly'));
  assert.equal(offer(s, p0, cardOf(p0, 'bat').id, 'p2', 'bat'), false, 'wrong stage');
});
t('start opens in offer stage with a connected first player', () => {
  const s = start(mk(4));
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'offer');
  assert.ok(s.players.some(p => p.id === s.turnId && p.connected));
});

// ---- judge ----
t('judge correct on a true claim: giver takes the card and starts next', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], true));
  assert.equal(displayCount(s, 'p0', 'cockroach'), 1, 'giver takes it');
  assert.equal(s.stage, 'offer');
  assert.equal(s.turnId, 'p0', 'giver starts the next round');
  assert.equal(s.rounds.length, 1);
  assert.equal(s.rounds[0].correct, true);
  assert.equal(s.rounds[0].takerId, 'p0');
});
t('judge correct on a false claim: giver takes the card', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.ok(judge(s, s.players[1], false));
  assert.equal(displayCount(s, 'p0', 'cockroach'), 1);
  assert.equal(s.turnId, 'p0');
});
t('judge wrong: recipient takes the card and starts next', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], false));
  assert.equal(displayCount(s, 'p1', 'cockroach'), 1, 'recipient takes it');
  assert.equal(s.turnId, 'p1', 'recipient starts the next round');
  assert.equal(s.rounds[0].correct, false);
});
t('fourth card of a kind loses at once', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  setDisplay(s, 'p1', ['cockroach', 'cockroach', 'cockroach']);
  doOffer(s, 'cockroach', 'p1', 'bat');
  assert.ok(judge(s, s.players[1], true), 'wrong guess: claim was false');
  assert.equal(s.phase, 'results');
  assert.equal(s.loserId, 'p1');
  assert.deepEqual(s.winnerIds.sort(), ['p0', 'p2', 'p3']);
  assert.equal(s.stage, null);
});
t('all 8 types on display is NOT a loss (base game, not Royal)', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setDisplay(s, 'p0', CREATURES);
  setHand(s, 'p0', ['bat', 'fly']);
  doOffer(s, 'bat', 'p1', 'bat');
  assert.ok(judge(s, s.players[1], true));
  assert.equal(s.phase, 'playing', 'one of each is not a loss in the base game');
});

// ---- peek / pass on ----
t('peek: stage pass, peeker joins seenBy, turn stays with peeker', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.ok(peek(s, s.players[1]));
  assert.equal(s.stage, 'pass');
  assert.ok(s.current.seenBy.includes('p1'));
  assert.equal(s.turnId, 'p1');
});
t('peek refused when nobody is unseen (2 players): recipient must judge', () => {
  const s = start(mk(2));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.equal(unseenPlayers(s).length, 0);
  assert.equal(peek(s, s.players[1]), false);
  assert.equal(s.stage, 'decide');
});
t('passOn: new claim and recipient, chain grows, stage decide', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.ok(peek(s, s.players[1]));
  assert.ok(passOn(s, s.players[1], 'p2', 'toad'));
  assert.equal(s.current.recipientId, 'p2');
  assert.equal(s.current.claim, 'toad');
  assert.deepEqual(s.current.chain, ['p0', 'p1']);
  assert.equal(s.stage, 'decide');
  assert.equal(s.turnId, 'p2');
});
t('passOn rejects: seen player, self, bad claim', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.ok(peek(s, s.players[1]));
  const p1 = s.players[1];
  assert.equal(passOn(s, p1, 'p0', 'toad'), false, 'giver already saw it');
  assert.equal(passOn(s, p1, 'p1', 'toad'), false, 'self');
  assert.equal(passOn(s, p1, 'p2', 'dragon'), false, 'bad claim');
});
t('last unseen player must judge: chain visits everyone, then peek refused', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  assert.ok(peek(s, s.players[1]));
  assert.ok(passOn(s, s.players[1], 'p2', 'toad'));
  assert.ok(peek(s, s.players[2]));
  assert.ok(passOn(s, s.players[2], 'p3', 'rat'));
  assert.equal(unseenPlayers(s).length, 0);
  assert.equal(peek(s, s.players[3]), false, 'last unseen player must judge');
  assert.ok(judge(s, s.players[3], true));
});

// ---- empty hand ----
t('taker with an empty hand at round start loses', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach']);
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], true), 'correct guess: giver takes it');
  assert.equal(s.phase, 'results');
  assert.equal(s.loserId, 'p0', 'must start the next round with no cards');
});
t('playing your last hand card is NOT an immediate loss', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach']);
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], false), 'wrong guess: recipient takes it');
  assert.equal(s.phase, 'playing', 'the chain resolves first');
  assert.equal(s.turnId, 'p1');
});

// ---- state views ----
t('publicState hides the transit kind, hands and set-aside; privateState only for giver/peekers', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  doOffer(s, 'cockroach', 'p1', 'fly');
  const pub = publicState(s);
  assert.ok(!JSON.stringify(pub).includes('cockroach'), 'transit kind never in public state');
  assert.equal(pub.current.claim, 'fly', 'the claim is public');
  for (const p of pub.players) assert.ok(!('hand' in p) && typeof p.handCount === 'number', 'hands are counts only');
  assert.equal(privateState(s, s.players[0]).knownCardKind, 'cockroach', 'giver knows it');
  assert.equal(privateState(s, s.players[1]).knownCardKind, null, 'recipient judges blind');
  assert.equal(privateState(s, s.players[2]).knownCardKind, null, 'bystander knows nothing');
  assert.ok(peek(s, s.players[1]));
  assert.equal(privateState(s, s.players[1]).knownCardKind, 'cockroach', 'peeker learns it');
  // Set-aside cards never leak through public state either.
  const s2 = start(mk(2));
  const pub2 = JSON.stringify(publicState(s2));
  for (const c of s2.setAside) assert.ok(!pub2.includes(c.id), 'set-aside id never in public state');
});

console.log(`\n${n} tests, ${process.exitCode ? 'FAILURES' : 'all passed'}`);
