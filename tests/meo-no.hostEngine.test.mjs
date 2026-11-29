// Mèo Nổ host-engine tests (disconnects, Nope-window timer pause,
// per-round bot state). The engine is TS in the client tree; run:
//   esbuild games/meo-no/logic.ts --format=esm --outfile=games/meo-no/logic.mjs
//   esbuild client/src/games/meo-no/hostEngine.ts --bundle --format=esm --outfile=tests/meo-no.hostEngine.bundle.mjs
//   then node this file. Delete the generated .mjs files afterwards.
// Engine privates (botActionTurn, pausedTurnMs, sync) are compile-time
// only — the tests read them to assert the engine's own bookkeeping.
import { strict as assert } from 'node:assert';
import { resolvePendingAction } from '../games/meo-no/logic.mjs';
import { HostEngine } from './meo-no.hostEngine.bundle.mjs';

let n = 0;
const t = (name, fn) => {
  n++;
  try { fn(); console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; }
};
const hooks = { sendPub() {}, sendPriv() {} };
const C = (id, kind, variant) => ({ id, kind, ...(variant ? { variant } : {}) });
const mkEngine = (names) => {
  const eng = new HostEngine('TST', hooks);
  names.forEach((name, i) => eng.addPlayer('p' + i, name, i === 0));
  eng.startRound();
  return eng;
};

t('H1: guests disconnecting leaves the sole contender the winner at once', () => {
  const eng = mkEngine(['Hải', 'Mít', 'Bơ']);
  try {
    assert.equal(eng.state.phase, 'playing');
    eng.disconnect('p1');
    assert.equal(eng.state.phase, 'playing'); // 2 contenders left — game goes on
    eng.disconnect('p2');
    assert.equal(eng.state.phase, 'results'); // sole contender wins at once
    assert.equal(eng.state.winner, 'p0');
    assert.equal(eng.state.players.find(p => p.id === 'p0').connected, true);
  } finally { eng.dispose(); }
});

t('H2: a middle turn-player disconnect passes the turn to the next seat, not p0', () => {
  const eng = mkEngine(['Hải', 'Mít', 'Bơ', 'Na']);
  try {
    eng.state.turn = 'p1'; // Mít holds the turn
    eng.disconnect('p1');
    assert.equal(eng.state.turn, 'p2'); // Bơ, sitting after Mít
    assert.equal(eng.state.phase, 'playing');
  } finally { eng.dispose(); }
});

t('H3: the actor disconnecting mid Nope-window resolves it at once — no double advance', () => {
  const eng = mkEngine(['Hải', 'Mít', 'Bơ', 'Na']);
  try {
    const s = eng.state;
    s.players[0].hand = [C('sk-1', 'skip')];
    s.players[1].hand = [C('np-1', 'nope')]; // someone can block, so the window stays open
    s.turn = 'p0';
    eng.handle(s.players[0], { action: 'playCard', cardId: 'sk-1' });
    assert.ok(s.pendingAction, 'window must be open');
    assert.equal(s.turn, 'p0'); // turn still with the actor during the window
    eng.disconnect('p0');
    assert.equal(s.pendingAction, null); // window claimed at once
    assert.equal(s.turn, 'p1'); // exactly one advance, to the next seat
    assert.equal(s.phase, 'playing');
  } finally { eng.dispose(); }
});

t('L15: a Nope window pauses the turn clock — the victim keeps their time', () => {
  const eng = mkEngine(['Hải', 'Mít']);
  try {
    const s = eng.state;
    s.config.timerEnabled = true;
    eng.startRound();
    assert.ok(s.turnEndsAt && s.turnEndsAt - Date.now() > 20000, 'fresh 30s clock');
    s.players[0].hand = [C('sh-1', 'shuffle')];
    s.players[1].hand = [C('np-1', 'nope')]; // window stays open (early-resolve needs a blocker)
    s.turn = 'p0';
    eng.handle(s.players[0], { action: 'playCard', cardId: 'sh-1' });
    assert.ok(s.pendingAction, 'window must be open');
    assert.ok(eng.pausedTurnMs !== null && eng.pausedTurnMs > 20000, 'clock frozen with its remainder');
    resolvePendingAction(s); // window closes unblocked — Shuffle keeps the turn
    eng.sync();
    assert.equal(s.turn, 'p0');
    assert.ok(s.turnEndsAt && s.turnEndsAt - Date.now() > 20000, 'turn clock restored after the window');
    assert.equal(eng.pausedTurnMs, null);
  } finally { eng.dispose(); }
});

t('L16: startRound clears per-round bot state (botActionTurn et al)', () => {
  const eng = new HostEngine('TST', hooks);
  try {
    eng.addPlayer('p0', 'Hải', true);
    eng.handle(eng.state.players[0], { action: 'addBot' });
    const bot = eng.state.players.find(p => p.isBot);
    assert.ok(bot, 'a bot must join');
    eng.startRound(); // round 1
    // Pretend the bot already used its one action on turnCount 1.
    eng.botActionTurn.set(bot.id, 1);
    eng.botPending.add('stale-key');
    eng.botNopeDecided.set('stale-nope', true);
    eng.startRound(); // round 2 — turnCount restarts at 1
    assert.equal(eng.botActionTurn.size, 0, 'stale turnCount must not eat round 2 actions');
    assert.equal(eng.botPending.size, 0);
    assert.equal(eng.botNopeDecided.size, 0);
  } finally { eng.dispose(); }
});

console.log(`\n== ${n} meo-no host-engine tests, exit ${process.exitCode ? 'FAIL' : 'PASS'}`);
