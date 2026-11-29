// Sushi Go! host-engine tests: closed-tab rejoin (H1) + nextRound from the
// round-3 breakdown (M4).
// Run:
//   ./client/node_modules/.bin/esbuild client/src/games/sushi-go/hostEngine.ts --bundle --format=esm --outfile=games/sushi-go/hostEngine.mjs --log-level=error
//   node --test tests/sushi-go.hostEngine.test.mjs
// (then delete the generated .mjs file.)
import { strict as assert } from 'node:assert';
import { test as t } from 'node:test';
import { HostEngine } from '../games/sushi-go/hostEngine.mjs';

function mkEngine() {
  const errors = [];
  const hooks = {
    sendPub: () => {},
    sendPriv: () => {},
    sendError: (pid, msg) => { errors.push([pid, msg]); },
  };
  const e = new HostEngine('TEST1', hooks);
  const host = e.addPlayer('h', 'Host', true);
  const p2 = e.addPlayer('p2', 'Mít', false);
  const p3 = e.addPlayer('p3', 'Bơ', false);
  return { e, host, p2, p3, errors };
}
/** A started game (round 1, 3 players, 9-card hands). */
function mkGame() {
  const x = mkEngine();
  x.e.handle(x.host, { action: 'startGame' });
  assert.equal(x.e.state.phase, 'playing');
  return x;
}
const deckOf = (n) => Array.from({ length: n }, (_, i) => ({ id: 'c' + i, kind: 'tempura' }));

// ---- H1: closed-tab rejoin ----
t('H1: fresh joiner mid-game is still rejected when nobody is disconnected', () => {
  const { e } = mkGame();
  assert.equal(e.canAcceptJoin('stranger'), 'started');
  assert.equal(e.state.players.length, 3);
  e.dispose();
});

t('H1: same-id rejoin (F5, same tab) reconnects the seat', () => {
  const { e } = mkGame();
  e.disconnect('p2');
  assert.equal(e.canAcceptJoin('p2'), 'ok');
  const back = e.addPlayer('p2', 'Mít', false);
  assert.equal(back.connected, true);
  assert.equal(e.state.players.length, 3);
  e.dispose();
});

t('H1: closed-tab rejoin (new id, same name) adopts the seat with hand/score kept', () => {
  const { e } = mkGame();
  const before = e.state.players.find(p => p.id === 'p2');
  before.score = 7;
  before.tableau = [{ id: 't1', kind: 'tempura' }];
  const handBefore = [...before.hand];
  e.disconnect('p2');
  assert.equal(e.state.players.find(p => p.id === 'p2').connected, false);
  // A fresh tab gets a NEW client id (sessionStorage) — the id check can
  // never match, so the gate opens because a seat is vacant-disconnected.
  assert.equal(e.canAcceptJoin('new-tab-id'), 'ok');
  const back = e.addPlayer('new-tab-id', 'Mít', false);
  assert.equal(e.state.players.length, 3); // no duplicate seat
  assert.equal(back.score, 7);
  assert.deepEqual(back.tableau, [{ id: 't1', kind: 'tempura' }]);
  assert.deepEqual(back.hand, handBefore);
  assert.equal(back.connected, true);
  assert.equal(e.state.players.some(p => p.id === 'p2'), false); // stale id gone
  assert.equal(e.state.players.find(p => p.id === 'new-tab-id').name, 'Mít');
  e.dispose();
});

t('H1: a pick made before the tab closed survives the rejoin under the new id', () => {
  const { e, p2 } = mkGame();
  const cardId = p2.hand[0].id;
  e.handle(p2, { action: 'pickCards', cardIds: [cardId] });
  assert.deepEqual(Object.keys(e.state.picks), ['p2']);
  e.disconnect('p2');
  const back = e.addPlayer('new-tab-id', 'Mít', false);
  assert.equal(back.id, 'new-tab-id');
  assert.deepEqual(e.state.picks['new-tab-id'], { cardIds: [cardId], useChopsticks: false });
  assert.equal(e.state.picks['p2'], undefined);
  e.dispose();
});

t('H1: stranger (name matches no vacant seat) gets GAME_STARTED and no seat', () => {
  const { e, errors } = mkGame();
  e.disconnect('p2');
  assert.equal(e.canAcceptJoin('stranger-id'), 'ok'); // gate is open: a seat is vacant
  e.addPlayer('stranger-id', 'Khách', false);
  assert.equal(e.state.players.length, 3); // nobody added mid-draft
  assert.equal(e.state.players.some(p => p.id === 'stranger-id'), false);
  assert.deepEqual(errors, [['stranger-id', 'GAME_STARTED']]);
  e.dispose();
});

t('H1: ambiguous name (two disconnected seats share it) is not adopted', () => {
  const { e, errors } = mkEngine();
  // Lobby allows the duplicate name; both seats disconnect mid-game.
  e.addPlayer('p4', 'Mít', false);
  e.handle(e.state.players[0], { action: 'startGame' });
  e.disconnect('p2');
  e.disconnect('p4');
  assert.equal(e.canAcceptJoin('new-tab-id'), 'ok');
  e.addPlayer('new-tab-id', 'Mít', false);
  assert.equal(e.state.players.length, 4);
  assert.deepEqual(errors, [['new-tab-id', 'GAME_STARTED']]);
  e.dispose();
});

t('H1: lobby behaviour unchanged (open room ok, full room full)', () => {
  const { e } = mkEngine();
  assert.equal(e.canAcceptJoin('new'), 'ok');
  e.addPlayer('p4', 'Na', false);
  e.addPlayer('p5', 'Tí', false);
  assert.equal(e.canAcceptJoin('late'), 'full');
  e.dispose();
});

// ---- M4: nextRound from roundEnd ----
t('M4: host nextRound from round 2 breakdown deals round 3', () => {
  const { e, host } = mkGame();
  e.state.phase = 'roundEnd'; e.state.round = 2;
  e.state.deck = deckOf(108);
  e.handle(host, { action: 'nextRound' });
  assert.equal(e.state.round, 3);
  assert.equal(e.state.phase, 'playing');
  assert.equal(e.state.players[0].hand.length, 9);
  e.dispose();
});

t('M4: host nextRound from round 3 breakdown finishes the game', () => {
  const { e, host } = mkGame();
  e.state.phase = 'roundEnd'; e.state.round = 3;
  e.state.players[0].score = 10; e.state.players[1].score = 9; e.state.players[2].score = 8;
  e.handle(host, { action: 'nextRound' });
  assert.equal(e.state.phase, 'results');
  assert.deepEqual(e.state.winners, ['h']);
  e.dispose();
});

t('M4: nextRound ignored for non-hosts and outside roundEnd', () => {
  const { e, p2 } = mkGame();
  e.state.phase = 'roundEnd'; e.state.round = 2;
  e.state.deck = deckOf(108);
  e.handle(p2, { action: 'nextRound' });
  assert.equal(e.state.phase, 'roundEnd');
  assert.equal(e.state.round, 2);
  e.state.phase = 'playing';
  e.handle(e.state.players[0], { action: 'nextRound' });
  assert.equal(e.state.phase, 'playing');
  e.dispose();
});
