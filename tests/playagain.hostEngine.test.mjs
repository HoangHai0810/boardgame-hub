// playAgain ("Về phòng chờ") from roundEnd + results (v57).
// Run:
//   ./client/node_modules/.bin/esbuild client/src/games/love-letter/hostEngine.ts --bundle --format=esm --outfile=games/love-letter/hostEngine.mjs --log-level=error
//   ./client/node_modules/.bin/esbuild client/src/games/gian-diep/hostEngine.ts --bundle --format=esm --outfile=games/gian-diep/hostEngine.mjs --log-level=error
//   node --test tests/playagain.hostEngine.test.mjs
// (then delete the generated .mjs files.)
import { strict as assert } from 'node:assert';
import { test as t } from 'node:test';
import { HostEngine as LLEngine } from '../games/love-letter/hostEngine.mjs';
import { HostEngine as GDEngine } from '../games/gian-diep/hostEngine.mjs';

const hooks = { sendPub: () => {}, sendPriv: () => {} };
function mk(Engine, n = 3) {
  const e = new Engine('TEST1', hooks);
  const host = e.addPlayer('h', 'Host', true);
  e.addPlayer('p2', 'Hai', false);
  e.addPlayer('p3', 'Ba', false);
  return { e, host };
}
let n = 0;
function check(name, fn) { t(name, () => { fn(); n++; }); }

// Love Letter
{
  const { e, host } = mk(LLEngine);
  const p2 = e.state.players[1];
  e.state.phase = 'roundEnd'; e.state.round = 2;
  e.state.players.forEach(p => { p.tokens = 1; p.hand = [{ id: 'x', kind: 'guard', value: 1 }]; });
  check('LL: host playAgain from roundEnd -> lobby, tokens reset', () => {
    e.handle(host, { action: 'playAgain' });
    assert.equal(e.state.phase, 'lobby');
    assert.equal(e.state.round, 1);
    assert.equal(e.state.players.every(p => p.tokens === 0 && p.hand.length === 0), true);
  });
  const { e: e2, host: h2 } = mk(LLEngine);
  e2.state.phase = 'results';
  check('LL: host playAgain from results -> lobby', () => {
    e2.handle(h2, { action: 'playAgain' });
    assert.equal(e2.state.phase, 'lobby');
  });
  const { e: e3, host: h3 } = mk(LLEngine);
  e3.state.phase = 'playing';
  check('LL: playAgain from playing is ignored', () => {
    e3.handle(h3, { action: 'playAgain' });
    assert.equal(e3.state.phase, 'playing');
  });
  const { e: e4 } = mk(LLEngine);
  e4.state.phase = 'roundEnd';
  check('LL: non-host playAgain is ignored', () => {
    e4.handle(e4.state.players[1], { action: 'playAgain' });
    assert.equal(e4.state.phase, 'roundEnd');
  });
}
// Gián Điệp
{
  const { e, host } = mk(GDEngine);
  e.state.phase = 'roundEnd'; e.state.round = 2;
  e.state.players.forEach(p => { p.score = 3; p.roundWins = 1; });
  check('GD: host playAgain from roundEnd -> lobby, scores reset', () => {
    e.handle(host, { action: 'playAgain' });
    assert.equal(e.state.phase, 'lobby');
    assert.equal(e.state.round, 1);
    assert.equal(e.state.players.every(p => p.score === 0 && p.roundWins === 0), true);
  });
  const { e: e2, host: h2 } = mk(GDEngine);
  e2.state.phase = 'results';
  check('GD: host playAgain from results -> lobby', () => {
    e2.handle(h2, { action: 'playAgain' });
    assert.equal(e2.state.phase, 'lobby');
  });
  const { e: e3, host: h3 } = mk(GDEngine);
  e3.state.phase = 'playing';
  check('GD: playAgain from playing is ignored', () => {
    e3.handle(h3, { action: 'playAgain' });
    assert.equal(e3.state.phase, 'playing');
  });
  const { e: e4 } = mk(GDEngine);
  e4.state.phase = 'roundEnd';
  check('GD: non-host playAgain is ignored', () => {
    e4.handle(e4.state.players[1], { action: 'playAgain' });
    assert.equal(e4.state.phase, 'roundEnd');
  });
}
console.log(`\n${n}/8 playAgain checks passed`);
