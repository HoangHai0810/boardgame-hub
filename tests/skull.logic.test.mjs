// Skull engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/skull/logic.ts --bundle --format=esm --outfile=games/skull/logic.mjs
//      node tests/skull.logic.test.mjs   (delete games/skull/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, ante, anteRandom, place, challenge, raiseBid, passBid,
  flip, chooseLose, autoStep, startError, totalDiscs, legalFlipTargets,
  publicState, privateState, addBot, removeBot,
  MIN_PLAYERS, MAX_PLAYERS, POINTS_TO_WIN,
} from '../games/skull/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: stable shuffle, first player = players[0].
const rng0 = () => 0;
let seed = 12345;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], points: 0, eliminated: false });
const mk = (count = 4, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const setHand = (s, id, kinds) => {
  const p = s.players.find(x => x.id === id);
  p.hand = kinds.map((k, i) => ({ id: `${id}-${k}-${i}`, kind: k }));
};
const discOf = (p, kind) => p.hand.find(d => d.kind === kind);
const anteKind = (s, p, kind) => {
  const d = discOf(p, kind);
  assert.ok(d, `${p.id} has a ${kind}`);
  assert.ok(ante(s, p, d.id), `${p.id} antes ${kind}`);
};
const anteAll = (s, kind = 'rose') => { for (const p of s.players) anteKind(s, p, kind); };
const turnPlayer = (s) => s.players.find(p => p.id === s.turnId);
/** Drive the bidding to its end: every non-bidder passes. */
const passAllBids = (s) => {
  let guard = 0;
  while (s.stage === 'bid' && guard++ < 20) {
    const p = turnPlayer(s);
    assert.ok(p, 'a bidder owes a pass');
    assert.ok(passBid(s, p), `${p.id} passes`);
  }
  assert.equal(s.stage, 'flip', 'bidding ended in the flip stage');
};
/** All ante roses, the first player opens a challenge of `bid`; everyone else passes. */
const toFlip = (s, bid) => {
  anteAll(s, 'rose');
  assert.equal(s.stage, 'place');
  const first = turnPlayer(s);
  assert.ok(challenge(s, first, bid), `challenge ${bid}`);
  if (s.stage === 'bid') passAllBids(s);
  assert.equal(s.stage, 'flip');
  return first;
};

// ---- setup ----
t('startError: fewer than 3 players cannot start; 3–6 can', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(startError(mk(6)), null);
});

t('startGame: 4 discs each (3 rose + 1 skull), stage ante, round 1', () => {
  const s = start(mk(4));
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'ante');
  assert.equal(s.roundNo, 1);
  for (const p of s.players) {
    assert.equal(p.hand.length, 4);
    assert.equal(p.hand.filter(d => d.kind === 'rose').length, 3);
    assert.equal(p.hand.filter(d => d.kind === 'skull').length, 1);
    assert.equal(p.points, 0);
    assert.equal(p.eliminated, false);
  }
  assert.ok(s.firstPlayerId);
});

// ---- ante ----
t('ante: one disc each, all in opens the place phase with the first player', () => {
  const s = start(mk(4));
  const [a, b] = s.players;
  assert.ok(ante(s, a, discOf(a, 'rose').id));
  assert.equal(s.stage, 'ante');
  assert.ok(!ante(s, a, discOf(a, 'skull').id), 'cannot ante twice');
  assert.ok(!ante(s, b, 'no-such-disc'), 'cannot ante a disc not in hand');
  anteKind(s, b, 'rose');
  anteKind(s, s.players[2], 'rose');
  anteKind(s, s.players[3], 'rose');
  assert.equal(s.stage, 'place');
  assert.equal(s.turnId, s.firstPlayerId);
  assert.equal(totalDiscs(s), 4);
  assert.equal(a.hand.length, 3);
});

// ---- place ----
t('place: adds a disc and advances the turn; wrong turn and empty hand rejected', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  const second = s.players.find(p => p.id !== first.id);
  assert.ok(!place(s, second, discOf(second, 'rose').id), 'not your turn');
  assert.ok(place(s, first, discOf(first, 'rose').id));
  assert.equal(s.stacks[first.id].length, 2);
  assert.equal(s.turnId, s.players[(s.players.indexOf(first) + 1) % 4].id);
  // A player with an empty hand cannot place: give p3 a single disc, ante it, then place fails.
  const s2 = start(mk(3));
  setHand(s2, 'p0', ['rose']);
  setHand(s2, 'p1', ['rose', 'rose', 'rose', 'skull']);
  setHand(s2, 'p2', ['rose', 'rose', 'rose', 'skull']);
  anteAll(s2);
  const lone = s2.players[0];
  assert.equal(lone.hand.length, 0);
  // Drive the turn to the lone player.
  let guard = 0;
  while (s2.turnId !== 'p0' && guard++ < 10) {
    const tp = turnPlayer(s2);
    place(s2, tp, discOf(tp, 'rose').id);
  }
  assert.equal(s2.turnId, 'p0');
  assert.ok(!place(s2, lone, 'anything'), 'empty hand cannot place');
  assert.ok(challenge(s2, lone, 1), 'empty hand must challenge');
});

// ---- challenge / bid ----
t('challenge: bid must be 1..discs on the table', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  assert.ok(!challenge(s, first, 0), 'bid 0 rejected');
  assert.ok(!challenge(s, first, 5), 'bid above the total rejected');
  assert.ok(!challenge(s, s.players[1], 1), 'non-turn player cannot challenge');
  assert.ok(challenge(s, first, 2));
  assert.equal(s.stage, 'bid');
  assert.deepEqual(s.bid, { amount: 2, bidderId: first.id });
  assert.equal(s.turnId, s.players[(s.players.indexOf(first) + 1) % 4].id);
});

t('challenge at the maximum ends bidding at once', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  assert.ok(challenge(s, first, 4));
  assert.equal(s.stage, 'flip');
  assert.equal(s.challengerId, first.id);
});

t('bid: raise must be higher and within the total; bidder has no turn', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  challenge(s, first, 1);
  const second = turnPlayer(s);
  assert.ok(!raiseBid(s, second, 1), 'raise must be higher');
  assert.ok(!raiseBid(s, second, 5), 'raise above the total rejected');
  assert.ok(raiseBid(s, second, 3));
  assert.equal(s.bid.amount, 3);
  assert.equal(s.bid.bidderId, second.id);
  assert.ok(!raiseBid(s, second, 4), 'the bidder cannot raise their own bid');
  assert.ok(!passBid(s, second), 'the bidder cannot pass');
});

t('bid: everyone else passes, the highest bidder is the challenger', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  challenge(s, first, 1);
  const second = turnPlayer(s);
  raiseBid(s, second, 2);
  // Turn is now the third player; pass everyone left.
  passAllBids(s);
  assert.equal(s.challengerId, second.id);
  assert.equal(s.bid.amount, 2);
});

t('bid: a passed player is out of the bidding but their discs still count', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  challenge(s, first, 1);
  const second = turnPlayer(s);
  assert.ok(passBid(s, second));
  assert.ok(s.passedBid.includes(second.id));
  assert.ok(!passBid(s, second), 'cannot pass twice');
  assert.equal(totalDiscs(s), 4, 'passed discs stay on the table');
  passAllBids(s);
  assert.equal(s.challengerId, first.id);
});

t('bid: raising to the maximum ends bidding at once', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  challenge(s, first, 1);
  const second = turnPlayer(s);
  assert.ok(raiseBid(s, second, 4));
  assert.equal(s.stage, 'flip');
  assert.equal(s.challengerId, second.id);
});

// ---- flip ----
t('flip: own stack first — flipping an opponent while own discs remain is rejected', () => {
  const s = start(mk(4));
  const ch = toFlip(s, 2);
  const other = s.players.find(p => p.id !== ch.id);
  assert.ok(!flip(s, ch, other.id), 'cannot flip an opponent first');
  assert.deepEqual(legalFlipTargets(s), [ch.id]);
  assert.ok(flip(s, ch, ch.id), 'own top flips (a rose)');
  assert.equal(s.flipsDone, 1);
});

t('flip: top-down order — the most recently placed disc flips first', () => {
  const s = start(mk(4));
  // p0 antes a skull, then buries it under a rose; p0 challenges 2 and
  // flips their own stack: the rose (placed last) first, then the skull.
  const ch = s.players[0];
  setHand(s, 'p0', ['skull', 'rose', 'rose', 'rose']);
  anteKind(s, ch, 'skull');
  for (const p of s.players.slice(1)) anteKind(s, p, 'rose');
  assert.equal(s.stage, 'place');
  assert.equal(s.turnId, 'p0');
  assert.ok(place(s, ch, discOf(ch, 'rose').id), 'p0 tops the skull with a rose');
  // The other three each add a rose; the turn comes back to p0.
  let guard = 0;
  while (s.turnId !== 'p0' && guard++ < 10) {
    const tp = turnPlayer(s);
    assert.ok(place(s, tp, discOf(tp, 'rose').id));
  }
  assert.ok(challenge(s, ch, 2));
  passAllBids(s);
  assert.equal(s.challengerId, 'p0');
  assert.ok(flip(s, ch, ch.id));
  assert.equal(s.flipped[0].kind, 'rose', 'the top disc flips first');
  assert.ok(flip(s, ch, ch.id));
  assert.equal(s.rounds[0].flips[1].kind, 'skull', 'then the buried skull');
  assert.equal(s.rounds[0].outcome, 'fail');
  assert.equal(s.stage, 'chooseLose', 'own skull: the challenger picks the lost disc');
});

t('flip: a bid smaller than my stack flips only the bid count from my stack', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  place(s, first, discOf(first, 'rose').id);
  place(s, turnPlayer(s), discOf(turnPlayer(s), 'rose').id);
  // Turn is back to the first player (4 players, 2 placed): challenge 2.
  let guard = 0;
  while (s.turnId !== first.id && guard++ < 10) {
    const tp = turnPlayer(s);
    place(s, tp, discOf(tp, 'rose').id);
  }
  assert.equal(s.turnId, first.id);
  assert.equal(s.stacks[first.id].length, 2);
  challenge(s, first, 2);
  passAllBids(s);
  assert.ok(flip(s, first, first.id));
  assert.ok(flip(s, first, first.id));
  assert.equal(s.rounds[0].flips.length, 2, 'exactly the bid count flipped');
  assert.ok(s.rounds[0].flips.every(f => f.playerId === first.id), 'both from my own stack');
  assert.equal(first.points, 1, 'won with exactly the bid, both from my own stack');
  assert.equal(s.stage, 'ante');
});

t('flip: after my stack is exhausted I may flip any opponent stack', () => {
  const s = start(mk(4));
  anteAll(s);
  const first = turnPlayer(s);
  // Bid 3 with only 1 disc of my own: my rose, then two opponents' roses.
  challenge(s, first, 3);
  passAllBids(s);
  assert.ok(flip(s, first, first.id));
  assert.deepEqual(legalFlipTargets(s).sort(), s.players.filter(p => p.id !== first.id).map(p => p.id).sort());
  const other = s.players.find(p => p.id !== first.id);
  assert.ok(flip(s, first, other.id));
  const third = s.players.find(p => p.id !== first.id && p.id !== other.id);
  assert.ok(flip(s, first, third.id));
  assert.equal(first.points, 1);
});

// ---- win / lose ----
t('win: two successful challenges wins the game', () => {
  const s = start(mk(3));
  for (let w = 0; w < 2; w++) {
    anteAll(s);
    const first = turnPlayer(s);
    challenge(s, first, 1);
    passAllBids(s);
    assert.ok(flip(s, first, first.id));
    if (w === 0) {
      assert.equal(first.points, 1);
      assert.equal(s.phase, 'playing');
      assert.equal(s.firstPlayerId, first.id, 'the challenger goes first next round');
    }
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.winnerId, s.players[0].id);
});

t('fail by an opponent skull: challenger loses one random disc, kind stays secret', () => {
  const s = start(mk(4));
  // p1 antes a skull; p0 (first player) challenges 2 and flips p1's skull second.
  const [p0, p1] = s.players;
  setHand(s, 'p1', ['skull', 'rose', 'rose', 'rose']);
  anteKind(s, p0, 'rose');
  anteKind(s, p1, 'skull');
  anteKind(s, s.players[2], 'rose');
  anteKind(s, s.players[3], 'rose');
  assert.equal(s.turnId, 'p0');
  challenge(s, p0, 2);
  passAllBids(s);
  const handBefore = p0.hand.length;
  assert.ok(flip(s, p0, p0.id), 'own rose first');
  assert.ok(flip(s, p0, p1.id), 'then the skull');
  assert.equal(s.stage, 'ante', 'round over, next round started');
  assert.equal(p0.hand.length, handBefore, 'returned discs minus the one lost');
  assert.equal(s.rounds[0].outcome, 'fail');
  assert.equal(s.rounds[0].skullOwnerId, 'p1');
  // The lost disc's kind is nowhere in public state.
  const pub = JSON.stringify(publicState(s));
  assert.ok(!pub.includes('lostDisc') && !pub.includes('lostKind'), 'no lost-disc field leaks');
  assert.equal(s.firstPlayerId, 'p0', 'a surviving challenger goes first next round');
});

t('fail by my own skull: I choose which disc to lose', () => {
  const s = start(mk(4));
  const [p0] = s.players;
  anteKind(s, p0, 'skull');
  for (const p of s.players.slice(1)) anteKind(s, p, 'rose');
  challenge(s, p0, 1);
  passAllBids(s);
  assert.ok(flip(s, p0, p0.id), 'flipped my own skull');
  assert.equal(s.stage, 'chooseLose');
  assert.equal(s.turnId, p0.id);
  // My hand (returned discs): 3 roses + 1 skull. Lose a rose, keep the skull.
  const rose = discOf(p0, 'rose');
  assert.ok(chooseLose(s, p0, rose.id));
  assert.equal(p0.hand.length, 3);
  assert.equal(p0.hand.filter(d => d.kind === 'skull').length, 1, 'the skull stays in hand');
  assert.equal(p0.hand.filter(d => d.kind === 'rose').length, 2);
  assert.equal(s.stage, 'ante');
});

t('elimination: losing the last disc eliminates the challenger; the skull owner goes first', () => {
  const s = start(mk(3));
  const [p0, p1, p2] = s.players;
  setHand(s, 'p0', ['skull']); // one disc left
  setHand(s, 'p1', ['rose', 'rose', 'rose', 'skull']);
  setHand(s, 'p2', ['rose', 'rose', 'rose', 'skull']);
  anteKind(s, p0, 'skull');
  anteKind(s, p1, 'rose');
  anteKind(s, p2, 'rose');
  assert.equal(s.turnId, 'p0');
  challenge(s, p0, 1);
  passAllBids(s);
  assert.ok(flip(s, p0, p0.id), 'own skull');
  assert.equal(s.stage, 'chooseLose');
  assert.ok(chooseLose(s, p0, discOf(p0, 'skull').id));
  assert.equal(p0.eliminated, true);
  assert.equal(s.phase, 'playing', 'two players remain');
  assert.equal(s.firstPlayerId, s.players[(s.players.indexOf(p0) + 1) % 3].id,
    'self-elimination: the next player clockwise goes first');
  // The eliminated player no longer antes.
  assert.ok(!ante(s, p0, 'x'), 'eliminated players cannot ante');
});

t('elimination by an opponent skull: the skull owner goes first next round', () => {
  const s = start(mk(3));
  const [p0, p1, p2] = s.players;
  setHand(s, 'p0', ['rose']); // one disc left
  setHand(s, 'p1', ['skull', 'rose', 'rose', 'rose']);
  setHand(s, 'p2', ['rose', 'rose', 'rose', 'skull']);
  anteKind(s, p0, 'rose');
  anteKind(s, p1, 'skull');
  anteKind(s, p2, 'rose');
  challenge(s, p0, 2);
  passAllBids(s);
  assert.ok(flip(s, p0, p0.id), 'own rose');
  assert.ok(flip(s, p0, p1.id), "p1's skull");
  assert.equal(p0.eliminated, true);
  assert.equal(s.firstPlayerId, 'p1', "the skull's owner goes first");
});

t('last player standing wins immediately', () => {
  const s = start(mk(3));
  const [p0, p1, p2] = s.players;
  setHand(s, 'p0', ['rose']);
  setHand(s, 'p1', ['rose']);
  setHand(s, 'p2', ['skull', 'rose', 'rose', 'rose']);
  // Round 1: p0 challenges 2, flips own rose then p2's skull, loses last disc.
  anteKind(s, p0, 'rose');
  anteKind(s, p1, 'rose');
  anteKind(s, p2, 'skull');
  challenge(s, p0, 2);
  passAllBids(s);
  flip(s, p0, p0.id);
  flip(s, p0, p2.id);
  assert.equal(p0.eliminated, true);
  assert.equal(s.phase, 'playing');
  // Round 2: the skull's owner (p2) goes first. p2 antes a rose and
  // buries it under the skull; p1 challenges 2, flips own rose, then
  // p2's top skull — and loses their last disc.
  anteKind(s, p1, 'rose');
  anteKind(s, p2, 'rose');
  assert.equal(s.turnId, 'p2');
  assert.ok(place(s, p2, discOf(p2, 'skull').id), 'p2 tops the rose with the skull');
  assert.equal(s.turnId, 'p1');
  challenge(s, p1, 2);
  passAllBids(s);
  flip(s, p1, p1.id);
  flip(s, p1, p2.id);
  assert.equal(p1.eliminated, true);
  assert.equal(s.phase, 'results');
  assert.equal(s.winnerId, 'p2');
});

// ---- autoStep / disconnect defaults ----
t('autoStep: ante fills every missing ante; place adds a disc; bid passes; flip flips; chooseLose loses one', () => {
  const s = start(mk(4, { turnSeconds: 30 }));
  autoStep(s);
  assert.equal(s.stage, 'place');
  assert.equal(totalDiscs(s), 4);
  const before = totalDiscs(s);
  autoStep(s);
  assert.equal(totalDiscs(s), before + 1, 'a random disc was placed');
  // Force the turn player to challenge, then auto-pass the bids.
  const tp = turnPlayer(s);
  challenge(s, tp, 1);
  let guard = 0;
  while (s.stage === 'bid' && guard++ < 10) autoStep(s);
  assert.equal(s.stage, 'flip');
  // Auto-flip until the challenge resolves.
  guard = 0;
  while (s.stage === 'flip' && guard++ < 10) autoStep(s);
  assert.ok(s.stage === 'ante' || s.stage === 'chooseLose' || s.phase === 'results');
  if (s.stage === 'chooseLose') {
    const ch = s.players.find(p => p.id === s.challengerId);
    const handBefore = ch.hand.length;
    autoStep(s);
    assert.equal(ch.hand.length, handBefore - 1);
    assert.equal(s.stage, 'ante');
  }
});

t('disconnect default: a disconnected player is auto-anted at the next round', () => {
  const s = start(mk(4));
  s.players[1].connected = false;
  anteAll(s);
  const first = turnPlayer(s);
  challenge(s, first, 1);
  passAllBids(s);
  flip(s, first, first.id);
  assert.equal(s.stage, 'ante', 'new round started');
  assert.ok(s.anted.includes('p1'), 'the disconnected player was auto-anted');
  assert.equal(s.stacks['p1'].length, 1);
  // The round still opens once the connected players ante.
  for (const p of s.players) {
    if (p.connected && !s.anted.includes(p.id)) anteKind(s, p, 'rose');
  }
  assert.equal(s.stage, 'place');
});

t('autoStep with an empty hand opens a bid of 1', () => {
  const s = start(mk(3));
  setHand(s, 'p0', ['rose']);
  anteAll(s);
  let guard = 0;
  while (s.turnId !== 'p0' && guard++ < 10) {
    const tp = turnPlayer(s);
    place(s, tp, discOf(tp, 'rose').id);
  }
  assert.equal(s.turnId, 'p0');
  autoStep(s);
  assert.equal(s.stage, 'bid');
  assert.equal(s.bid.amount, 1);
});

// ---- bots ----
t('addBot/removeBot: bots count toward the minimum, room caps at 6', () => {
  const s = mk(1);
  assert.ok(addBot(s));
  assert.ok(addBot(s));
  assert.equal(startError(s), null);
  assert.equal(s.players.filter(p => p.isBot).length, 2);
  const bot = s.players.find(p => p.isBot);
  assert.ok(removeBot(s, bot.id));
  assert.ok(!removeBot(s, 'p0'), 'cannot remove a human');
  while (s.players.length < MAX_PLAYERS) addBot(s);
  assert.equal(addBot(s), null, 'room full');
});

// ---- secrecy ----
t('secrecy: public state never carries face-down disc kinds or hands', () => {
  const s = start(mk(4));
  anteAll(s);
  const pub = publicState(s);
  assert.ok(!JSON.stringify(pub).includes('"rose"') && !JSON.stringify(pub).includes('"skull"'),
    'no disc kinds leak before any flip');
  for (const st of pub.stacks) {
    assert.equal(typeof st.count, 'number');
    assert.ok(!('kind' in st), 'stack entries carry counts only');
  }
  // Private state: my hand is mine; nobody else's hand is visible.
  const me = s.players[0];
  const priv = privateState(s, me);
  assert.equal(priv.hand.length, 3);
  assert.deepEqual(priv.myStack, ['rose']);
  const other = privateState(s, s.players[1]);
  assert.ok(!other.hand.some(d => d.id.startsWith('p0-')), 'no other hand leaks');
});

t('secrecy: private state is invariant to opponents hidden stack kinds', () => {
  const s1 = start(mk(4));
  const s2 = start(mk(4));
  anteKind(s1, s1.players[0], 'rose');
  anteKind(s2, s2.players[0], 'rose');
  // Opponents ante different kinds in the two states.
  anteKind(s1, s1.players[1], 'rose');
  anteKind(s2, s2.players[1], 'skull');
  anteKind(s1, s1.players[2], 'rose');
  anteKind(s2, s2.players[2], 'skull');
  anteKind(s1, s1.players[3], 'rose');
  anteKind(s2, s2.players[3], 'rose');
  const me = s1.players[0];
  assert.deepEqual(privateState(s1, me), privateState(s2, me));
  const pub1 = publicState(s1);
  const pub2 = publicState(s2);
  assert.deepEqual(pub1.stacks, pub2.stacks, 'public stacks show counts only');
});

// ---- simulation ----
t('simulation: 200 random games all terminate with a winner', () => {
  for (let g = 0; g < 200; g++) {
    const s = start(mk(3 + (g % 4), { turnSeconds: 0 }), rngSeed);
    let steps = 0;
    while (s.phase !== 'results' && steps++ < 5000) autoStep(s, rngSeed);
    assert.equal(s.phase, 'results', `game ${g} finished`);
    assert.ok(s.winnerId, `game ${g} has a winner`);
    const w = s.players.find(p => p.id === s.winnerId);
    assert.ok(w.points >= POINTS_TO_WIN || s.players.filter(p => !p.eliminated).length === 1,
      `game ${g} winner by points or last standing`);
  }
});

console.log(`\n${n} skull logic tests run`);
