// Sushi Go! engine unit tests. Run: esbuild games/sushi-go/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, buildDeck, dealCount, startGame, startRound,
  pickCards, autoPick, resolvePickPhase, scoreMaki, scoreRound, scorePuddings, scoreTableau,
  passDirection, unusedWasabi, hasChopsticks, publicState, privateState,
  advanceAfterRoundEnd,
  MIN_PLAYERS, MAX_PLAYERS, ROUNDS, DEFAULT_CONFIG,
} from '../games/sushi-go/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng = () => 0.5;
const C = (id, kind) => ({ id, kind });
const mkPlayer = (id, hand, tableau = []) => ({
  id, name: id, isHost: id === 'p0', connected: true,
  hand, tableau, dipped: [], puddings: [], score: 0, wins: 0,
});
/** A playing state with the given hands (and optional tableaus). */
const mk = (hands, tableaus = [], config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  s.players = hands.map((h, i) => mkPlayer('p' + i, h, tableaus[i] ?? []));
  s.phase = 'playing'; s.round = 1; s.turnCount = 1;
  s.pickEndsAt = Date.now() + 30000;
  s.deck = [];
  return s;
};

t('limits 2-5, 3 rounds, pick 20/30/45/free default 30', () => {
  assert.equal(MIN_PLAYERS, 2); assert.equal(MAX_PLAYERS, 5);
  assert.equal(ROUNDS, 3);
  assert.equal(DEFAULT_CONFIG.pickSeconds, 30);
  assert.equal(DEFAULT_CONFIG.passRightRound2, false);
});

t('pickSeconds 0 (Tự do, design v56): no pick clock, pickEndsAt stays null', () => {
  const s = createGame('ABCDE');
  s.players = [0, 1, 2].map(i => mkPlayer('p' + i, []));
  s.config.pickSeconds = 0;
  startGame(s, rng);
  assert.equal(s.phase, 'playing');
  assert.equal(s.pickEndsAt, null);
  // All three pick — the turn resolves by itself (maybeResolve inside
  // pickCards) and advances — still no clock.
  const before = s.turnCount;
  s.players.forEach(p => assert.equal(pickCards(s, p, [p.hand[0].id], false, rng), true));
  assert.equal(s.turnCount, before + 1);
  assert.equal(s.pickEndsAt, null);
});

t('deck is 108 cards with the rulebook counts', () => {
  const d = buildDeck();
  assert.equal(d.length, 108);
  const count = k => d.filter(c => c.kind === k).length;
  assert.equal(count('tempura'), 14); assert.equal(count('sashimi'), 14); assert.equal(count('dumpling'), 14);
  assert.equal(count('maki1'), 6); assert.equal(count('maki2'), 12); assert.equal(count('maki3'), 8);
  assert.equal(count('salmon'), 10); assert.equal(count('squid'), 5); assert.equal(count('egg'), 5);
  assert.equal(count('pudding'), 10); assert.equal(count('wasabi'), 6); assert.equal(count('chopsticks'), 4);
});

t('deal counts 10/9/8/7 by player count, one deck serves all rounds', () => {
  assert.equal(dealCount(2), 10); assert.equal(dealCount(3), 9);
  assert.equal(dealCount(4), 8); assert.equal(dealCount(5), 7);
  const s = createGame('ABCDE');
  s.players = [0, 1, 2].map(i => mkPlayer('p' + i, []));
  startGame(s, rng);
  assert.equal(s.phase, 'playing');
  assert.equal(s.players[0].hand.length, 9);
  assert.equal(s.deck.length, 108 - 27);
  // Round 2 deals from the same deck (no reshuffle, no reset).
  s.round = 2; startRound(s, rng);
  assert.equal(s.players[0].hand.length, 9);
  assert.equal(s.deck.length, 108 - 54);
});

t('pick resolves only when every connected player picked; hands pass left', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'salmon'), C('a3', 'dumpling')],
    [C('b1', 'sashimi'), C('b2', 'egg'), C('b3', 'maki1')],
    [C('c1', 'dumpling'), C('c2', 'maki1'), C('c3', 'tempura')],
  ]);
  assert.equal(pickCards(s, s.players[0], ['a1'], false), true);
  assert.equal(s.phase, 'playing'); // still waiting on p1, p2
  assert.equal(pickCards(s, s.players[0], ['a2'], false), false); // already picked
  assert.equal(pickCards(s, s.players[1], ['b9'], false), false); // not in hand
  assert.equal(pickCards(s, s.players[1], ['b1', 'b2'], false), false); // 2 cards, no chopsticks
  assert.equal(pickCards(s, s.players[1], ['b1'], false), true);
  assert.equal(pickCards(s, s.players[2], ['c1'], false), true);
  // All picked: revealed + passed left (p0 gets p1's remaining hand).
  assert.equal(s.players[0].tableau[0].kind, 'tempura');
  assert.deepEqual(s.players[0].hand.map(c => c.id), ['b2', 'b3']);
  assert.deepEqual(s.players[1].hand.map(c => c.id), ['c2', 'c3']);
  assert.deepEqual(s.players[2].hand.map(c => c.id), ['a2', 'a3']);
  assert.equal(s.turnCount, 2);
});

t('pass right in round 2 when the variant is on', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'salmon'), C('a3', 'dumpling')],
    [C('b1', 'sashimi'), C('b2', 'egg'), C('b3', 'maki1')],
    [C('c1', 'dumpling'), C('c2', 'maki1'), C('c3', 'tempura')],
  ], [], { passRightRound2: true });
  s.round = 2;
  assert.equal(passDirection(s), 'right');
  pickCards(s, s.players[0], ['a1'], false);
  pickCards(s, s.players[1], ['b1'], false);
  pickCards(s, s.players[2], ['c1'], false);
  assert.deepEqual(s.players[0].hand.map(c => c.id), ['c2', 'c3']); // from p2 (right)
  assert.deepEqual(s.players[1].hand.map(c => c.id), ['a2', 'a3']);
  assert.deepEqual(s.players[2].hand.map(c => c.id), ['b2', 'b3']);
  const s2 = mk([[], [], []]);
  s2.round = 1; s2.config.passRightRound2 = true;
  assert.equal(passDirection(s2), 'left');
  s2.round = 3;
  assert.equal(passDirection(s2), 'left');
});

t('final 1-card hand is placed face-up at once and the round ends', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'tempura')],
    [C('b1', 'tempura'), C('b2', 'tempura')],
  ]);
  pickCards(s, s.players[0], ['a1'], false);
  pickCards(s, s.players[1], ['b1'], false);
  // Passed 1-card hands are auto-placed (the other player's tempura);
  // round scored.
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.players[0].tableau.length, 2);
  assert.equal(s.players[1].tableau.length, 2);
  assert.equal(s.players[0].hand.length, 0);
  assert.equal(s.roundScores.length, 1);
  assert.equal(s.roundScores[0].per.p0.tempura, 5); // a pair
  assert.equal(s.roundScores[0].per.p1.tempura, 5);
  assert.equal(s.players[0].score, 5);
});

t('nigiri MUST dip on an unused wasabi; second nigiri does not', () => {
  // 4-card hands so the rotation can be followed: turn 1 p0 dips the
  // salmon; the squid reaches p0 again on turn 3, with no free wasabi.
  const s = mk([
    [C('n1', 'salmon'), C('n2', 'squid'), C('t1', 'tempura'), C('t2', 'dumpling')],
    [C('b1', 'egg'), C('b2', 'egg'), C('b3', 'egg'), C('b4', 'egg')],
  ], [[C('w1', 'wasabi')], []]);
  pickCards(s, s.players[0], ['n1'], false);
  pickCards(s, s.players[1], ['b1'], false);
  assert.deepEqual(s.players[0].dipped, ['n1']);
  assert.equal(unusedWasabi(s.players[0]), 0);
  // Turn 2: p0 picks an egg, p1 passes the squid on by picking tempura.
  pickCards(s, s.players[0], ['b2'], false);
  pickCards(s, s.players[1], ['t1'], false);
  // Turn 3: p0 now holds the squid — it must NOT dip (wasabi is used).
  assert.ok(s.players[0].hand.some(c => c.id === 'n2'));
  pickCards(s, s.players[0], ['n2'], false);
  pickCards(s, s.players[1], ['b3'], false);
  assert.deepEqual(s.players[0].dipped, ['n1']);
  // Salmon dipped 6 + egg (turn 2) 1 + squid plain 3 + final auto-placed egg 1.
  assert.equal(scoreTableau(s.players[0]).nigiri, 6 + 1 + 3 + 1);
});

t('a wasabi picked in the SAME reveal never dips a nigiri picked with it', () => {
  const s = mk([
    [C('w9', 'wasabi'), C('n1', 'salmon'), C('t1', 'tempura')],
    [C('b1', 'egg'), C('b2', 'egg'), C('b3', 'egg')],
  ], [[C('ch1', 'chopsticks')], []]);
  assert.equal(pickCards(s, s.players[0], ['w9', 'n1'], true), true);
  pickCards(s, s.players[1], ['b1'], false);
  assert.deepEqual(s.players[0].dipped, []); // wasabi was not "already" in front
  assert.equal(scoreTableau(s.players[0]).nigiri, 2); // plain salmon
});

t('chopsticks: pick 2, returns to hand, is passed on; needs a front chopsticks', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'sashimi'), C('a3', 'dumpling')],
    [C('b1', 'egg'), C('b2', 'egg'), C('b3', 'egg')],
  ], [[C('ch1', 'chopsticks')], []]);
  assert.equal(hasChopsticks(s.players[0]), true);
  assert.equal(pickCards(s, s.players[0], ['a1', 'a2'], true), true);
  assert.equal(pickCards(s, s.players[1], ['b1'], false), true);
  assert.equal(s.players[0].tableau.length, 2); // chopsticks left the tableau
  assert.equal(hasChopsticks(s.players[0]), false);
  // The chopsticks was returned to the hand and passed left to p1.
  assert.ok(s.players[1].hand.some(c => c.kind === 'chopsticks'));
  assert.deepEqual(s.players[1].hand.map(c => c.id).sort(), ['a3', 'ch1'].sort());
  // No chopsticks in front → a 2-pick is rejected.
  const s2 = mk([[C('a1', 'tempura'), C('a2', 'sashimi')], [C('b1', 'egg'), C('b2', 'egg')]]);
  assert.equal(pickCards(s2, s2.players[0], ['a1', 'a2'], true), false);
  assert.equal(pickCards(s2, s2.players[0], ['a1', 'a2'], false), false);
});

t('chopsticks on a 2-card hand: both picked, chopsticks is the card passed', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'sashimi')],
    [C('b1', 'egg'), C('b2', 'egg')],
  ], [[C('ch1', 'chopsticks')], []]);
  pickCards(s, s.players[0], ['a1', 'a2'], true);
  pickCards(s, s.players[1], ['b1'], false);
  // p1 received only the chopsticks as the final card → placed face-up.
  assert.equal(s.phase, 'roundEnd');
  assert.ok(s.players[1].tableau.some(c => c.kind === 'chopsticks'));
  assert.equal(s.players[1].hand.length, 0);
});

t('autoPick fills a missing pick at random and the turn resolves', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'salmon'), C('a3', 'dumpling')],
    [C('b1', 'sashimi'), C('b2', 'egg'), C('b3', 'maki1')],
  ]);
  pickCards(s, s.players[0], ['a1'], false);
  autoPick(s, rng); // p1 timed out — rng 0.5 picks b2 (index 1 of 3)
  assert.equal(s.players[1].tableau[0].id, 'b2');
  assert.equal(s.turnCount, 2);
});

t('a disconnected player never holds the table: resolve fills them in', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'salmon'), C('a3', 'dumpling')],
    [C('b1', 'sashimi'), C('b2', 'egg'), C('b3', 'maki1')],
  ]);
  s.players[1].connected = false;
  pickCards(s, s.players[0], ['a1'], false);
  // p0 picked, p1 disconnected → resolved at once with a random pick.
  assert.equal(s.turnCount, 2);
  assert.equal(s.players[1].tableau.length, 1);
});

t('tempura pairs 5, sashimi sets of 3 are 10, leftovers 0', () => {
  const p = mkPlayer('p0', [], [
    C('t1', 'tempura'), C('t2', 'tempura'), C('t3', 'tempura'),
    C('s1', 'sashimi'), C('s2', 'sashimi'),
    C('s3', 'sashimi'), C('s4', 'sashimi'), C('s5', 'sashimi'), C('s6', 'sashimi'),
  ]);
  const b = scoreTableau(p);
  assert.equal(b.tempura, 5); // 3 tempura = 1 pair
  assert.equal(b.sashimi, 20); // 6 sashimi = 2 sets
});

t('dumpling table 1/3/6/10/15, capped at 5+', () => {
  const pts = [0, 1, 2, 3, 4, 5, 6].map(nk => {
    const p = mkPlayer('p0', [], Array.from({ length: nk }, (_, i) => C('d' + i, 'dumpling')));
    return scoreTableau(p).dumpling;
  });
  assert.deepEqual(pts, [0, 1, 3, 6, 10, 15, 15]);
});

t('maki: most 6, second 3, ties split, no second on a tie for most', () => {
  // 5, 3, 3, 2 — the rulebook example: 6, then 3 split 1+1.
  const withIcons = (id, n) => {
    const tab = [];
    let left = n;
    while (left >= 3) { tab.push(C('m' + tab.length, 'maki3')); left -= 3; }
    while (left >= 2) { tab.push(C('m' + tab.length, 'maki2')); left -= 2; }
    while (left >= 1) { tab.push(C('m' + tab.length, 'maki1')); left -= 1; }
    return mkPlayer(id, [], tab);
  };
  let players = [withIcons('p0', 5), withIcons('p1', 3), withIcons('p2', 3), withIcons('p3', 2)];
  let m = scoreMaki(players);
  assert.deepEqual(m, { p0: 6, p1: 1, p2: 1 });
  // Tie for most: 4, 4, 2 → split 6 (3 each), NO second place.
  players = [withIcons('p0', 4), withIcons('p1', 4), withIcons('p2', 2)];
  m = scoreMaki(players);
  assert.deepEqual(m, { p0: 3, p1: 3 });
  // Tie for second: 5, 2, 2 → 6, then 3 split 1+1.
  players = [withIcons('p0', 5), withIcons('p1', 2), withIcons('p2', 2)];
  m = scoreMaki(players);
  assert.deepEqual(m, { p0: 6, p1: 1, p2: 1 });
  // Nobody holds any maki card → nobody scores.
  players = [mkPlayer('p0', [], [C('t1', 'tempura')]), mkPlayer('p1', [], [C('t2', 'tempura')])];
  assert.deepEqual(scoreMaki(players), {});
  // One player has maki, the rest have none → first 6, no second.
  players = [withIcons('p0', 2), mkPlayer('p1', [], [C('t1', 'tempura')])];
  assert.deepEqual(scoreMaki(players), { p0: 6 });
});

t('round scoring sums every category (puddings excluded)', () => {
  const s = mk([[], []], [
    [C('t1', 'tempura'), C('t2', 'tempura'), C('m1', 'maki2'), C('s1', 'squid'), C('w1', 'wasabi'), C('p1', 'pudding')],
    [C('m2', 'maki1'), C('d1', 'dumpling'), C('d2', 'dumpling')],
  ]);
  s.players[0].dipped = ['s1']; // squid on wasabi → 9
  const rs = scoreRound(s);
  assert.equal(rs.per.p0.maki, 6);
  assert.equal(rs.per.p0.tempura, 5);
  assert.equal(rs.per.p0.nigiri, 9);
  assert.equal(rs.per.p0.total, 20);
  assert.equal(rs.per.p1.maki, 3);
  assert.equal(rs.per.p1.dumpling, 3);
  assert.equal(rs.per.p1.total, 6);
});

t('puddings stay between rounds and score only at game end', () => {
  const s = mk([
    [C('a1', 'pudding'), C('a2', 'tempura'), C('a3', 'dumpling')],
    [C('b1', 'tempura'), C('b2', 'tempura'), C('b3', 'tempura')],
  ]);
  pickCards(s, s.players[0], ['a1'], false);
  pickCards(s, s.players[1], ['b1'], false);
  assert.equal(s.players[0].puddings.length, 1);
  assert.equal(s.players[0].tableau.length, 0); // pudding never enters the round tableau
  // Round ends; puddings survive into the next round's deal.
  pickCards(s, s.players[0], ['b2'], false);
  pickCards(s, s.players[1], ['a2'], false);
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.players[0].puddings.length, 1);
});

t('pudding scoring: most +6, fewest −6, splits, all-equal nothing', () => {
  const mkP = (id, n) => {
    const p = mkPlayer(id, []);
    p.puddings = Array.from({ length: n }, (_, i) => C('pd' + i, 'pudding'));
    return p;
  };
  // Rulebook example: 4, 3, 0, 0 → most 6, least split −3 each.
  let out = scorePuddings([mkP('p0', 4), mkP('p1', 3), mkP('p2', 0), mkP('p3', 0)]);
  assert.deepEqual(out, { p0: 6, p2: -3, p3: -3 });
  // Tie for most: 2, 2, 1 → split 6 (3 each), least −6.
  out = scorePuddings([mkP('p0', 2), mkP('p1', 2), mkP('p2', 1)]);
  assert.deepEqual(out, { p0: 3, p1: 3, p2: -6 });
  // All equal → nothing.
  out = scorePuddings([mkP('p0', 2), mkP('p1', 2), mkP('p2', 2)]);
  assert.deepEqual(out, {});
  // 2-player: nobody loses for puddings.
  out = scorePuddings([mkP('p0', 3), mkP('p1', 0)]);
  assert.deepEqual(out, { p0: 6 });
  // All equal (even 1–1 in 2P) → the rulebook's "no one scores anything".
  out = scorePuddings([mkP('p0', 1), mkP('p1', 1)]);
  assert.deepEqual(out, {});
});

t('full 3-round game: scores accumulate, winner by points then puddings', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0', []), mkPlayer('p1', [])];
  startGame(s, rng);
  assert.equal(s.round, 1);
  const playRound = (expectPhase, advance = true) => {
    while (s.phase === 'playing') {
      for (const p of s.players) {
        if (!s.picks[p.id]) pickCards(s, p, [p.hand[0].id], false);
      }
    }
    assert.equal(s.phase, expectPhase);
    if (expectPhase === 'roundEnd' && advance) assert.equal(advanceAfterRoundEnd(s, rng), true);
  };
  playRound('roundEnd');
  assert.equal(s.roundScores.length, 1);
  playRound('roundEnd');
  assert.equal(s.roundScores.length, 2);
  playRound('roundEnd', false);
  assert.equal(s.roundScores.length, 3);
  // Round 3 shows its breakdown first (v57 M4): results only after the
  // host advances from it — winners/puddings are not decided yet.
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.winners, null);
  assert.deepEqual(s.puddingScores, {});
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.phase, 'results');
  assert.ok(s.winners && s.winners.length >= 1);
  // Winner has the top score.
  const top = Math.max(...s.players.map(p => p.score));
  for (const id of s.winners) assert.equal(s.players.find(p => p.id === id).score, top);
});

t('advanceAfterRoundEnd: deals the next round, finishes after round 3, ignores other phases', () => {
  const s = createGame('ABCDE');
  s.players = [mkPlayer('p0', []), mkPlayer('p1', [])];
  // Not at a round end → ignored.
  assert.equal(advanceAfterRoundEnd(s, rng), false);
  assert.equal(s.phase, 'lobby');
  // Round 1 end → round 2 is dealt.
  startGame(s, rng);
  s.phase = 'roundEnd'; s.round = 1;
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.round, 2);
  assert.equal(s.phase, 'playing');
  assert.equal(s.players[0].hand.length, 10);
  // Round 3 end → results, with pudding scores and winners decided.
  s.phase = 'roundEnd'; s.round = 3;
  s.players[0].score = 5; s.players[1].score = 5;
  assert.equal(advanceAfterRoundEnd(s, rng), true);
  assert.equal(s.phase, 'results');
  assert.ok(s.winners && s.winners.length >= 1);
  assert.equal(advanceAfterRoundEnd(s, rng), false); // already finished
});

t('winner tie-break: equal points → most puddings wins; still tied → shared', () => {
  // Round 3, both players pick 2 tempura each (5 pts each), scores tied.
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'tempura')],
    [C('b1', 'tempura'), C('b2', 'tempura')],
  ]);
  s.round = 3;
  s.players[0].score = 10; s.players[1].score = 10;
  s.players[0].puddings = [C('pd1', 'pudding'), C('pd2', 'pudding')];
  s.players[1].puddings = [C('pd3', 'pudding')];
  pickCards(s, s.players[0], ['a1'], false);
  pickCards(s, s.players[1], ['b1'], false);
  // Final cards auto-place → round 3 scored → breakdown first (M4).
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.roundScores.length, 1);
  assert.equal(s.winners, null);
  assert.equal(advanceAfterRoundEnd(s), true);
  assert.equal(s.phase, 'results');
  assert.deepEqual(s.winners, ['p0']); // 15-15 on points, 2-1 on puddings
  // Shared win when puddings tie too.
  const s2 = mk([
    [C('a1', 'tempura'), C('a2', 'tempura')],
    [C('b1', 'tempura'), C('b2', 'tempura')],
  ]);
  s2.round = 3;
  s2.players[0].score = 10; s2.players[1].score = 10;
  s2.players[0].puddings = [C('pd1', 'pudding')];
  s2.players[1].puddings = [C('pd3', 'pudding')];
  pickCards(s2, s2.players[0], ['a1'], false);
  pickCards(s2, s2.players[1], ['b1'], false);
  assert.equal(s2.phase, 'roundEnd');
  assert.equal(advanceAfterRoundEnd(s2), true);
  assert.equal(s2.phase, 'results');
  assert.deepEqual([...s2.winners].sort(), ['p0', 'p1']);
});

t('public state hides hands; private state carries only my hand + pick', () => {
  const s = mk([
    [C('a1', 'tempura'), C('a2', 'salmon')],
    [C('b1', 'sashimi'), C('b2', 'egg')],
  ]);
  pickCards(s, s.players[0], ['a1'], false);
  const pub = publicState(s);
  assert.equal(JSON.stringify(pub).includes('a2'), false); // my unpicked hand card
  assert.equal(JSON.stringify(pub).includes('b1'), false); // opponent hand
  assert.deepEqual(pub.picksMade, ['p0']);
  // The picked card stays in the hand until the reveal moves it.
  assert.equal(pub.players[0].handCount, 2);
  const priv = privateState(s, s.players[0]);
  assert.deepEqual(priv.myHand.map(c => c.id), ['a1', 'a2']);
  assert.deepEqual(priv.myPick, { cardIds: ['a1'], useChopsticks: false });
  const priv1 = privateState(s, s.players[1]);
  assert.deepEqual(priv1.myHand.map(c => c.id), ['b1', 'b2']);
  assert.equal(priv1.myPick, null);
});

console.log(`\n${n} sushi-go logic tests`);
