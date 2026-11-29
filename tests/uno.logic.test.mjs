// Uno engine unit tests. Run: esbuild games/uno/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, buildDeck, deal, isPlayable, cardPoints,
  playCard, drawCard, passTurn, callUno, catchUno,
  takeDraw4, challengeWild4, pickColor, autoTurn, advanceTurn, nextPlayer,
  applyDisconnect, forfeitRound,
  publicState, privateState,
  MIN_PLAYERS, MAX_PLAYERS, TURN_MS,
} from '../games/uno/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const mkPlayer = (id, hand) => ({ id, name: id, isHost: id === 'p0', connected: true, hand, wins: 0, points: 0 });
const mk = (hands) => {
  const s = createGame('ABCDE');
  s.players = hands.map((h, i) => mkPlayer('p' + i, h));
  s.phase = 'playing'; s.turn = 'p0'; s.discard = [{ id: 'r5-0', color: 'red', kind: 'number', value: 5 }];
  s.currentColor = 'red'; s.deck = buildDeck().slice(0, 20);
  return s;
};
const C = (id, color, kind, value) => ({ id, color, kind, ...(value !== undefined ? { value } : {}) });

t('limits 2-10, 30s turns', () => { assert.equal(MIN_PLAYERS, 2); assert.equal(MAX_PLAYERS, 10); assert.equal(TURN_MS, 30000); });
t('deck is 108 cards', () => {
  const d = buildDeck();
  assert.equal(d.length, 108);
  assert.equal(new Set(d.map(c => c.id)).size, 108);
  assert.equal(d.filter(c => c.kind === 'wild').length, 4);
  assert.equal(d.filter(c => c.kind === 'wild4').length, 4);
  assert.equal(d.filter(c => c.color === 'red' && c.kind === 'number' && c.value === 0).length, 1);
  assert.equal(d.filter(c => c.color === 'red' && c.kind === 'number' && c.value === 5).length, 2);
  assert.equal(d.filter(c => c.kind === 'skip').length, 8);
});
t('deal gives 7 each', () => {
  const s = createGame('X');
  for (let i = 0; i < 4; i++) s.players.push(mkPlayer('p' + i, []));
  s.phase = 'playing'; // deal() deals; the phase is the hostEngine's job
  deal(s, () => 0.5);
  s.players.forEach(p => assert.equal(p.hand.length, 7));
  assert.equal(s.discard.length, 1);
  assert.equal(s.deck.length, 108 - 28 - 1);
  assert.ok(s.turn);
});
t('playable: color, number, symbol, wild', () => {
  const top = C('r5', 'red', 'number', 5);
  assert.equal(isPlayable(C('r7', 'red', 'number', 7), top, 'red'), true); // color
  assert.equal(isPlayable(C('b5', 'blue', 'number', 5), top, 'red'), true); // number
  assert.equal(isPlayable(C('b7', 'blue', 'number', 7), top, 'red'), false);
  assert.equal(isPlayable(C('w', 'wild', 'wild'), top, 'red'), true);
  const skipTop = C('rs', 'red', 'skip');
  assert.equal(isPlayable(C('bs', 'blue', 'skip'), skipTop, 'red'), true); // symbol
  assert.equal(isPlayable(C('br', 'blue', 'reverse'), skipTop, 'red'), false);
});
t('play a number card, turn advances', () => {
  const s = mk([[C('r7', 'red', 'number', 7)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.players[0].hand.length, 0); // won the round (1 card was the whole hand)
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'p0');
});
t('illegal plays are rejected', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'b7'), false); // blue 7 on red 5
  assert.equal(playCard(s, s.players[1], 'r1'), false); // not their turn
  assert.equal(playCard(s, s.players[0], 'nope'), false); // no such card
});
t('skip skips the next player', () => {
  const s = mk([[C('rs', 'red', 'skip'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'rs'), true);
  assert.equal(s.turn, 'p2');
});
t('reverse flips direction; in 2-player it acts as skip', () => {
  const s = mk([[C('rr', 'red', 'reverse'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'rr'), true);
  assert.equal(s.direction, -1);
  assert.equal(s.turn, 'p2'); // 3 players: reverse goes to p2
  const s2 = mk([[C('rr', 'red', 'reverse'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s2, s2.players[0], 'rr'), true);
  assert.equal(s2.turn, 'p0'); // 2 players: same player again
});
t('draw2 makes the next player draw 2 and lose the turn (stacking OFF)', () => {
  const s = mk([[C('rd', 'red', 'draw2'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  s.config.stacking = false; // immediate +2, the pre-stacking behaviour
  const before = s.players[1].hand.length;
  assert.equal(playCard(s, s.players[0], 'rd'), true);
  assert.equal(s.players[1].hand.length, before + 2);
  assert.equal(s.turn, 'p2');
});
t('stacking ON (default): +2 passes a debt of 2 to the next player, who may stack again', () => {
  const s = mk([
    [C('rd', 'red', 'draw2'), C('r1', 'red', 'number', 1)],
    [C('bd', 'blue', 'draw2'), C('b1', 'blue', 'number', 1)],
    [C('g1', 'green', 'number', 1)],
    [C('y1', 'yellow', 'number', 1)],
  ]);
  assert.equal(s.config.stacking, true); // design default
  assert.equal(playCard(s, s.players[0], 'rd'), true);
  assert.equal(s.drawDebt, 2);
  assert.equal(s.turn, 'p1');
  assert.equal(s.players[1].hand.length, 2); // nothing drawn yet
  // p1 answers with a +2 of another color (symbol match) — debt grows to 4.
  assert.equal(playCard(s, s.players[1], 'bd'), true);
  assert.equal(s.drawDebt, 4);
  assert.equal(s.turn, 'p2');
  // p2 has no +2: any other card is refused while the debt is owed…
  assert.equal(playCard(s, s.players[2], 'g1'), false);
  // …and drawing takes the whole debt and loses the turn.
  const before = s.players[2].hand.length;
  assert.equal(drawCard(s, s.players[2]), null);
  assert.equal(s.players[2].hand.length, before + 4);
  assert.equal(s.drawDebt, 0);
  assert.equal(s.turn, 'p3');
});
t('stacking ON: a +4 played onto a +2 debt adds 4 — taking it draws all 6', () => {
  const s = mk([
    [C('rd', 'red', 'draw2'), C('r1', 'red', 'number', 1)],
    [C('w4', 'wild', 'wild4'), C('b1', 'blue', 'number', 1)],
    [C('g1', 'green', 'number', 1)],
  ]);
  assert.equal(playCard(s, s.players[0], 'rd'), true);
  assert.equal(s.drawDebt, 2);
  assert.equal(playCard(s, s.players[1], 'w4', 'green'), true);
  assert.equal(s.pendingDraw4.count, 6);
  assert.equal(s.turn, 'p2');
  const before = s.players[2].hand.length;
  assert.equal(takeDraw4(s, s.players[2]), true);
  assert.equal(s.players[2].hand.length, before + 6);
  assert.equal(s.drawDebt, 0);
  assert.equal(s.turn, 'p0');
});
t('wild needs a color and sets it', () => {
  const s = mk([[C('w', 'wild', 'wild'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'w'), false); // no color
  assert.equal(playCard(s, s.players[0], 'w', 'blue'), true);
  assert.equal(s.currentColor, 'blue');
  assert.equal(s.turn, 'p1');
});
t('wild4 opens a challenge; take 4 loses the turn', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'w4', 'green'), true);
  assert.ok(s.pendingDraw4);
  assert.equal(s.turn, 'p1');
  const before = s.players[1].hand.length;
  assert.equal(takeDraw4(s, s.players[1]), true);
  assert.equal(s.players[1].hand.length, before + 4);
  assert.equal(s.turn, 'p2');
});
t('challenge: bluffer held the color, so THEY draw 4 and the challenger keeps the turn', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  // p0 still holds a red card after the +4 -> the challenge succeeds
  assert.equal(playCard(s, s.players[0], 'w4', 'green'), true);
  assert.equal(s.pendingDraw4.hadColor, true);
  const before = s.players[0].hand.length;
  assert.equal(challengeWild4(s, s.players[1]), true);
  assert.equal(s.players[0].hand.length, before + 4);
  assert.equal(s.turn, 'p1'); // challenger keeps the turn
});
t('challenge: no color held, the challenger draws 6', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'w4', 'green'), true);
  assert.equal(s.pendingDraw4.hadColor, false);
  const before = s.players[1].hand.length;
  assert.equal(challengeWild4(s, s.players[1]), true);
  assert.equal(s.players[1].hand.length, before + 6);
  assert.equal(s.turn, 'p2');
});
t('UNO: playing to 1 card sets the pending foul', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.unoPending, 'p0');
  assert.equal(callUno(s, s.players[0]), true);
  assert.equal(s.unoPending, null);
});
t('UNO: caught by another player draws 2', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  playCard(s, s.players[0], 'r7');
  assert.equal(catchUno(s, s.players[1], 'p0'), true);
  assert.equal(s.players[0].hand.length, 3);
  assert.equal(s.unoPending, null);
});
t('UNO: the next player acting first draws 2 automatically', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('r2', 'red', 'number', 2), C('b1', 'blue', 'number', 1)]]);
  playCard(s, s.players[0], 'r7');
  assert.equal(s.unoPending, 'p0');
  assert.equal(playCard(s, s.players[1], 'r2'), true);
  assert.equal(s.players[0].hand.length, 3); // 1 + 2 penalty
  assert.equal(s.unoPending, 'p1'); // p1 also played down to 1 card
});
t('UNO bell: pre-call with 2 cards on your turn arms, playing down to 1 creates no foul', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(callUno(s, s.players[0]), true);
  assert.equal(s.unoArmed, 'p0');
  assert.equal(s.unoPending, null);
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.players[0].hand.length, 1);
  assert.equal(s.unoPending, null); // pre-called: no foul
  assert.equal(s.unoArmed, null); // consumed
  assert.equal(publicState(s).unoArmed, null);
});
t('UNO bell: pre-call needs exactly 2 cards and your turn', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1), C('r2', 'red', 'number', 2)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(callUno(s, s.players[0]), false); // 3 cards
  assert.equal(callUno(s, s.players[1]), false); // not p1's turn
  assert.equal(s.unoArmed, null);
});
t('UNO bell: drawing a card voids the pre-call', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  callUno(s, s.players[0]);
  assert.equal(s.unoArmed, 'p0');
  s.deck = [C('g9', 'green', 'number', 9)];
  drawCard(s, s.players[0]);
  assert.equal(s.unoArmed, null);
  assert.equal(s.players[0].hand.length, 3);
});
t('UNO bell: a +2 on the armed player voids the pre-call (stacking OFF)', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('r2', 'red', 'draw2'), C('b1', 'blue', 'number', 1)]]);
  s.config.stacking = false; // the +2 must hit at once to void the pre-call
  callUno(s, s.players[0]);
  assert.equal(s.unoArmed, 'p0');
  s.turn = 'p1';
  assert.equal(playCard(s, s.players[1], 'r2'), true); // +2 hits p0
  assert.equal(s.unoArmed, null);
  assert.equal(s.players[0].hand.length, 4);
});
t('draw: unplayable card passes the turn at once', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  s.deck = [C('g9', 'green', 'number', 9)]; // drawn card cannot play on red 5
  const card = drawCard(s, s.players[0]);
  assert.equal(card?.id, 'g9');
  assert.equal(s.turn, 'p1'); // passed immediately
  assert.equal(s.players[0].hand.length, 2);
});
t('draw-until-playable ON: keeps drawing until a playable card appears', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  s.config.drawUntilPlayable = true;
  // Deck pops from the end: green 9, blue 8 (both dead on red 5), then red 9.
  s.deck = [C('r9', 'red', 'number', 9), C('b8', 'blue', 'number', 8), C('g9', 'green', 'number', 9)];
  const card = drawCard(s, s.players[0]);
  assert.equal(card?.id, 'r9');
  assert.equal(s.players[0].hand.length, 4); // drew 3 cards
  assert.equal(s.turn, 'p0'); // still my turn — the red 9 may be played
  assert.equal(s.drawnCardId, 'r9');
  assert.equal(playCard(s, s.players[0], 'r9'), true);
});
t('draw-until-playable OFF (default): draws exactly once', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  assert.equal(s.config.drawUntilPlayable, false); // design default
  s.deck = [C('r9', 'red', 'number', 9), C('b8', 'blue', 'number', 8), C('g9', 'green', 'number', 9)];
  const card = drawCard(s, s.players[0]);
  assert.equal(card?.id, 'g9'); // only the top card
  assert.equal(s.players[0].hand.length, 2);
  assert.equal(s.turn, 'p1');
});
t('must-call-UNO OFF: no foul is ever set and the bell/catch do nothing', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  s.config.mustCallUno = false;
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.players[0].hand.length, 1);
  assert.equal(s.unoPending, null); // no foul
  assert.equal(callUno(s, s.players[0]), false);
  assert.equal(catchUno(s, s.players[1], 'p0'), false);
  assert.equal(s.players[0].hand.length, 1); // no penalty drawn
  assert.equal(publicState(s).unoPending, null);
});
t('must-call-UNO ON (default): the foul is set as before', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(s.config.mustCallUno, true); // design default
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.unoPending, 'p0');
});
t('draw: a playable card may be played at once, or kept with a pass', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  s.deck = [C('r9', 'red', 'number', 9)];
  const card = drawCard(s, s.players[0]);
  assert.equal(card?.id, 'r9');
  assert.equal(s.turn, 'p0'); // still my turn
  assert.equal(s.drawnCardId, 'r9');
  assert.equal(playCard(s, s.players[0], 'b7'), false); // only the drawn card may be played now
  assert.equal(passTurn(s, s.players[0]), true);
  assert.equal(s.turn, 'p1');
});
t('win scores the points left in the other hands', () => {
  const s = mk([[C('r7', 'red', 'number', 7)], [C('b1', 'blue', 'number', 1), C('w', 'wild', 'wild'), C('rd', 'red', 'draw2')]]);
  assert.equal(cardPoints(C('w', 'wild', 'wild')), 50);
  assert.equal(cardPoints(C('rd', 'red', 'draw2')), 20);
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.winner, 'p0');
  assert.equal(s.roundPoints, 1 + 50 + 20);
  assert.equal(s.players[0].points, 71);
  assert.equal(s.players[0].wins, 1);
});
t('autoTurn: a forgotten turn draws 1 and passes', () => {
  const s = mk([[C('b7', 'blue', 'number', 7)], [C('r1', 'red', 'number', 1)]]);
  s.deck = [C('g9', 'green', 'number', 9)];
  autoTurn(s);
  assert.equal(s.players[0].hand.length, 2);
  assert.equal(s.turn, 'p1');
});
t('autoTurn: a forgotten +4 decision takes the 4', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  playCard(s, s.players[0], 'w4', 'green');
  autoTurn(s);
  assert.equal(s.players[1].hand.length, 5);
  assert.equal(s.turn, 'p2');
});
t('publicState exposes display-only handPoints (sum of card values in hand)', () => {
  const s = mk([
    [C('r7', 'red', 'number', 7), C('w', 'wild', 'wild')],
    [C('b1', 'blue', 'number', 1), C('rd', 'red', 'draw2')],
  ]);
  const pub = publicState(s);
  assert.equal(pub.players[0].handPoints, 7 + 50); // number 7 + wild 50
  assert.equal(pub.players[1].handPoints, 1 + 20); // number 1 + action 20
  // Display-only: the session score is untouched by handPoints.
  assert.equal(pub.players[0].points, 0);
  assert.equal(pub.players[0].handCount, 2);
});
t('publicState hides hands; privateState shows only mine', () => {
  const s = mk([[C('r7', 'red', 'number', 7)], [C('b1', 'blue', 'number', 1)]]);
  const pub = publicState(s);
  assert.equal(pub.players[0].handCount, 1);
  assert.equal(pub.players[0].hand, undefined);
  assert.equal(pub.topCard?.id, 'r5-0');
  const priv = privateState(s, s.players[0]);
  assert.equal(priv.myHand[0].id, 'r7');
  assert.equal(privateState(s, s.players[1]).myHand[0].id, 'b1');
});
t('pickColor resolves a first-card wild', () => {
  const s = createGame('X');
  for (let i = 0; i < 2; i++) s.players.push(mkPlayer('p' + i, []));
  s.phase = 'playing'; s.turn = 'p0'; s.colorPickPending = 'p0';
  assert.equal(pickColor(s, s.players[0], 'blue'), true);
  assert.equal(s.currentColor, 'blue');
  assert.equal(s.colorPickPending, null);
});

t('disconnect (M2): the turn advances from the departed seat, not to player #1', () => {
  const s = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  s.turn = 'p2'; s.players[2].connected = false;
  advanceTurn(s, 1);
  assert.equal(s.turn, 'p3'); // seat 3, NOT p0/p1
  assert.equal(nextPlayer(s, 1)?.id, 'p0'); // from live p3, next is p0 (p2 skipped)
  // nextPlayer from the departed seat itself also lands on p3.
  const s3 = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  s3.turn = 'p2'; s3.players[2].connected = false;
  assert.equal(nextPlayer(s3, 1)?.id, 'p3');
  // Reverse: from the departed seat backwards lands on p1.
  const s2 = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  s2.direction = -1; s2.turn = 'p2'; s2.players[2].connected = false;
  advanceTurn(s2, 1);
  assert.equal(s2.turn, 'p1');
  assert.equal(nextPlayer(s2, 1)?.id, 'p0');
});
t('disconnect (M6): a +4 pending on the departed target dies with them', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'w4', 'green'), true);
  assert.ok(s.pendingDraw4);
  assert.equal(s.turn, 'p1');
  s.players[1].connected = false;
  applyDisconnect(s, 'p1');
  assert.equal(s.pendingDraw4, null);
  assert.equal(s.drawDebt, 0);
  assert.equal(s.turn, 'p2'); // the next live player plays normally — no +4 lands on them
  assert.equal(s.phase, 'playing');
});
t('disconnect (M6): a stacked +2 debt owed by the departed player is voided', () => {
  const s = mk([[C('rd', 'red', 'draw2'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'rd'), true);
  assert.equal(s.drawDebt, 2);
  assert.equal(s.turn, 'p1');
  s.players[1].connected = false;
  applyDisconnect(s, 'p1');
  assert.equal(s.drawDebt, 0);
  assert.equal(s.turn, 'p2');
});
t('disconnect (M7): a first-card Wild pick moves to the next live player', () => {
  const s = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)]]);
  s.colorPickPending = 'p0';
  s.players[0].connected = false;
  applyDisconnect(s, 'p0');
  assert.equal(s.turn, 'p1');
  assert.equal(s.colorPickPending, 'p1');
  assert.equal(pickColor(s, s.players[1], 'blue'), true); // the round is not stuck
  assert.equal(s.currentColor, 'blue');
});
t('disconnect (M3): the last opponent leaving ends the round as a forfeit win', () => {
  const s = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1), C('w', 'wild', 'wild')]]);
  s.players[1].connected = false;
  applyDisconnect(s, 'p1');
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'p0');
  assert.equal(s.forfeitWinner, 'p0');
  assert.equal(publicState(s).forfeitWinner, 'p0');
  // A 4-player table losing one player keeps playing — no forfeit.
  const s4 = mk([[C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  s4.players[3].connected = false;
  applyDisconnect(s4, 'p3');
  assert.equal(s4.phase, 'playing');
  assert.equal(s4.forfeitWinner, null);
});
t('challenge (M5): the outcome is stamped as a visible lastEvent', () => {
  const s = mk([[C('w4', 'wild', 'wild4'), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'w4', 'green'), true);
  assert.equal(challengeWild4(s, s.players[1]), true);
  assert.equal(s.lastEvent.kind, 'challengeWin'); // p0 still held a red card
  assert.equal(s.lastEvent.seq, 1);
  assert.equal(publicState(s).lastEvent.kind, 'challengeWin');
  const s2 = mk([[C('w4', 'wild', 'wild4'), C('b1', 'blue', 'number', 1)], [C('g1', 'green', 'number', 1)], [C('y1', 'yellow', 'number', 1)]]);
  assert.equal(playCard(s2, s2.players[0], 'w4', 'green'), true);
  assert.equal(challengeWild4(s2, s2.players[1]), true);
  assert.equal(s2.lastEvent.kind, 'challengeLose');
  assert.equal(s2.lastEvent.seq, 1);
});
t('catchUno (M5): the catch is stamped as a visible lastEvent', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  playCard(s, s.players[0], 'r7');
  assert.equal(catchUno(s, s.players[1], 'p0'), true);
  assert.equal(s.lastEvent.kind, 'caughtUno');
  assert.equal(s.lastEvent.target, 'p0');
  assert.equal(s.lastEvent.seq, 1);
});
t('UNO foul (L8): a second foul by the same player bumps unoFoulSeq', () => {
  const s = mk([[C('r7', 'red', 'number', 7), C('r1', 'red', 'number', 1)], [C('b1', 'blue', 'number', 1)]]);
  assert.equal(playCard(s, s.players[0], 'r7'), true);
  assert.equal(s.unoPending, 'p0');
  assert.equal(s.unoFoulSeq, 1);
  assert.equal(catchUno(s, s.players[1], 'p0'), true);
  assert.equal(s.unoPending, null);
  // Caught: p0 drew 2 from the top of the test deck (red skip, red 9).
  // Play down to 1 a second time — r1, then the drawn red skip.
  assert.equal(s.players[0].hand.length, 3);
  s.turn = 'p0';
  assert.equal(playCard(s, s.players[0], 'r1'), true);
  assert.equal(s.players[0].hand.length, 2);
  assert.equal(s.unoPending, null); // 2 cards is no foul
  s.turn = 'p0';
  const last = s.players[0].hand.find(c => c.id === 'redskip-0');
  assert.ok(last);
  assert.equal(playCard(s, s.players[0], 'redskip-0'), true);
  assert.equal(s.unoPending, 'p0');
  assert.equal(s.unoFoulSeq, 2); // a new foul — the ack key changes, the banner re-shows
});

console.log(`\n== ${n} uno logic tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
