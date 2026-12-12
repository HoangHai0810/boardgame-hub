// Secret Hitler engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/secret-hitler/logic.ts --bundle --format=esm --outfile=games/secret-hitler/logic.mjs
//      node tests/secret-hitler.logic.test.mjs   (delete games/secret-hitler/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, startError, nominate, vote, presidentDiscard,
  chancellorDiscard, requestVeto, answerVeto, usePower, autoStep, markVoted,
  publicState, privateState, knownFascistIds, eligibleChancellorIds,
  suspicionScores, powerFor, vetoAvailable, addBot,
  ROLE_TABLE, POWER_TABLE, MIN_PLAYERS, MAX_PLAYERS,
} from '../games/secret-hitler/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// rng 0: deterministic shuffle AND the first president is always p0
// (Math.floor(0 * n) = 0), so tests can reason about the president.
const rng0 = () => 0;
let seed = 999;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, role: null, alive: true });
const mk = (count = 5) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  startGame(s, rng0);
  return s;
};
const byId = (s, id) => s.players.find(p => p.id === id);
const pres = (s) => byId(s, s.presidentId);
const hitler = (s) => s.players.find(p => p.role === 'hitler');
const fascist = (s) => s.players.find(p => p.role === 'fascist');
const liberals = (s) => s.players.filter(p => p.role === 'liberal');
/** Rig exact roles (test rigging, not a game path). */
const rigRoles = (s, roles) => s.players.forEach((p, i) => { p.role = roles[i]; });
/** Rig the deck (top first) and clear the discard pile. */
const rigDeck = (s, deck) => { s.deck = [...deck]; s.discardPile = []; };
/** Elect a government: president nominates `cand`, everyone alive votes Ja. */
const elect = (s, cand) => {
  assert.ok(nominate(s, pres(s), cand), `nominate ${cand}`);
  for (const p of s.players.filter(x => x.alive)) assert.ok(vote(s, p, 'ja'), `${p.id} votes ja`);
  assert.equal(s.stage, 'presidentDiscard', 'elected → president draws 3');
  return s;
};
/** Drive one legislative session with a rigged president hand; the
 *  chancellor enacts the tile at `enactIdx` of the passed pair. */
const legislate = (s, hand3, enactIdx = 1) => {
  s.presidentHand = [...hand3];
  assert.ok(presidentDiscard(s, pres(s), 0), 'president discards');
  assert.equal(s.stage, 'chancellorDiscard');
  const chanc = byId(s, s.chancellorId);
  assert.ok(chancellorDiscard(s, chanc, enactIdx === 0 ? 1 : 0), 'chancellor enacts');
};
/** Full round: elect + legislate. Returns the enacted policy. */
const playRound = (s, hand3, enactIdx = 1) => {
  const before = { l: s.liberalEnacted, f: s.fascistEnacted };
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  legislate(s, hand3, enactIdx);
  const enacted = s.liberalEnacted > before.l ? 'liberal' : s.fascistEnacted > before.f ? 'fascist' : null;
  return enacted;
};

t('role tables 5–10: exact liberal/fascist/hitler counts', () => {
  for (let n = 5; n <= 10; n++) {
    const s = mk(n);
    const counts = { liberal: 0, fascist: 0, hitler: 0 };
    for (const p of s.players) counts[p.role]++;
    const [wantL, wantF] = ROLE_TABLE[n];
    assert.equal(counts.liberal, wantL, `${n}p liberals`);
    assert.equal(counts.fascist, wantF, `${n}p fascists`);
    assert.equal(counts.hitler, 1, `${n}p hitler`);
    assert.equal(s.deck.length, 17, '17-tile deck');
    assert.equal(s.deck.filter(x => x === 'liberal').length, 6, '6 liberal tiles');
    assert.equal(s.deck.filter(x => x === 'fascist').length, 11, '11 fascist tiles');
  }
});

t('startError: 4 players too few, 5 ok, 11 too many', () => {
  const s4 = createGame('X');
  for (let i = 0; i < 4; i++) s4.players.push(mkPlayer('p' + i));
  assert.ok(startError(s4));
  const s5 = mk(5);
  assert.equal(startError(s5), null);
  const s11 = createGame('X');
  for (let i = 0; i < 11; i++) s11.players.push(mkPlayer('p' + i));
  assert.ok(startError(s11));
});

t('night knowledge 5p: Hitler and the Fascist know each other', () => {
  const s = mk(5);
  const h = hitler(s), f = fascist(s);
  assert.deepEqual(knownFascistIds(s, h).sort(), [h.id, f.id].sort());
  assert.deepEqual(knownFascistIds(s, f).sort(), [h.id, f.id].sort());
  for (const l of liberals(s)) assert.deepEqual(knownFascistIds(s, l), []);
  // privateState mirrors it (without self in fellowFascists).
  assert.deepEqual(privateState(s, h).fellowFascists, [f.id]);
  assert.deepEqual(privateState(s, f).fellowFascists, [h.id]);
  assert.equal(privateState(s, f).hitlerId, h.id);
  assert.equal(privateState(s, h).hitlerId, null);
});

t('night knowledge 7p: Fascists know Hitler, Hitler knows no Fascist', () => {
  const s = mk(7);
  const h = hitler(s);
  const fs = s.players.filter(p => p.role === 'fascist');
  assert.equal(fs.length, 2);
  for (const f of fs) {
    assert.deepEqual(knownFascistIds(s, f).sort(), [h.id, ...fs.map(x => x.id)].sort());
    assert.equal(privateState(s, f).hitlerId, h.id);
  }
  assert.deepEqual(knownFascistIds(s, h), [h.id]);
  assert.deepEqual(privateState(s, h).fellowFascists, []);
  assert.equal(privateState(s, h).hitlerId, null);
  for (const l of liberals(s)) {
    assert.deepEqual(privateState(s, l).fellowFascists, []);
    assert.equal(privateState(s, l).hitlerId, null);
  }
});

t('nomination: president nominates an eligible player; self and term-limited refused', () => {
  const s = mk(5);
  const p0 = pres(s);
  assert.equal(nominate(s, p0, p0.id), false, 'cannot nominate self');
  const nonPres = liberals(s).find(x => x.id !== p0.id);
  assert.equal(nominate(s, nonPres, 'p1'), false, 'only the president nominates');
  const cand = eligibleChancellorIds(s)[0];
  assert.ok(nominate(s, p0, cand), 'eligible nomination ok');
  assert.equal(s.stage, 'vote');
  assert.equal(s.candidateId, cand);
});

t('term limits: last elected President + Chancellor ineligible; failed nominations create none', () => {
  const s = mk(5);
  const firstPres = pres(s).id;
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  // Failed vote: nominate the same candidate again next round — the
  // failed pair must NOT be term-limited.
  const s2 = mk(5);
  const p2 = pres(s2);
  const c2 = eligibleChancellorIds(s2)[0];
  assert.ok(nominate(s2, p2, c2));
  for (const p of s2.players) vote(s2, p, 'nein');
  assert.equal(s2.stage, 'nominate', 'failed vote → next nomination');
  assert.equal(s2.tracker, 1);
  assert.equal(s2.lastPresidentId, null, 'no term limit from a failed nomination');
  assert.equal(s2.lastChancellorId, null);
  // Now the real limit: after a successful election both are out.
  assert.equal(eligibleChancellorIds(s).includes(firstPres), false, 'last president ineligible');
  assert.equal(eligibleChancellorIds(s).includes(s.lastChancellorId), false, 'last chancellor ineligible');
});

t('5-alive rule: with 5 alive only the last Chancellor is ineligible', () => {
  const s = mk(6);
  // Elect once, then kill one player so 5 remain alive.
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  legislate(s, ['liberal', 'liberal', 'liberal']);
  assert.equal(s.stage, 'nominate');
  const victim = s.players.find(p => p.alive && p.id !== s.presidentId && p.id !== s.lastPresidentId && p.id !== s.lastChancellorId);
  victim.alive = false;
  assert.equal(s.players.filter(p => p.alive).length, 5);
  // The last President must be nominatable now (5-alive rule).
  assert.equal(eligibleChancellorIds(s).includes(s.lastPresidentId), true, 'last president eligible at 5 alive');
  assert.equal(eligibleChancellorIds(s).includes(s.lastChancellorId), false, 'last chancellor still ineligible');
});

t('vote: strict majority Ja elects; tie and majority Nein fail', () => {
  const s = mk(5);
  const cand = eligibleChancellorIds(s)[0];
  assert.ok(nominate(s, pres(s), cand));
  // 2 Ja / 3 Nein → fail.
  const votes = ['ja', 'ja', 'nein', 'nein', 'nein'];
  s.players.forEach((p, i) => vote(s, p, votes[i]));
  assert.equal(s.stage, 'nominate', 'majority nein fails');
  assert.equal(s.tracker, 1);
  // Tie 2/2 with one abstention impossible — all 5 must vote; use a
  // 6p table for a real tie: 3 Ja / 3 Nein.
  const s6 = mk(6);
  const c6 = eligibleChancellorIds(s6)[0];
  assert.ok(nominate(s6, pres(s6), c6));
  s6.players.forEach((p, i) => vote(s6, p, i < 3 ? 'ja' : 'nein'));
  assert.equal(s6.stage, 'nominate', 'tie fails');
  assert.equal(s6.tracker, 1);
  // Dead players cannot vote and do not count toward the majority.
  const s7 = mk(5);
  const dead = s7.players.find(p => p.id !== s7.presidentId);
  dead.alive = false;
  const c7 = eligibleChancellorIds(s7)[0];
  assert.ok(nominate(s7, pres(s7), c7));
  assert.equal(vote(s7, dead, 'ja'), false, 'dead player cannot vote');
  // 4 alive: 3 Ja / 1 Nein elects.
  for (const p of s7.players.filter(x => x.alive)) vote(s7, p, p.id === 'p4' ? 'nein' : 'ja');
  assert.equal(s7.stage, 'presidentDiscard', '3 of 4 Ja elects');
});

t('tracker + chaos: 3rd failure top-decks a policy, resets tracker, forgets limits', () => {
  const s = mk(5);
  // Deck rigged so the top tile AFTER the first session draw is
  // Fascist (index 3): the first draw takes the first 3 tiles.
  rigDeck(s, ['fascist', 'liberal', 'fascist', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal']);
  // First elect once (creates term limits), then fail 3 in a row.
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  legislate(s, ['liberal', 'liberal', 'liberal']);
  const limPres = s.lastPresidentId, limChanc = s.lastChancellorId;
  assert.ok(limPres && limChanc, 'limits exist after election');
  for (let i = 0; i < 3; i++) {
    const c = eligibleChancellorIds(s)[0];
    assert.ok(nominate(s, pres(s), c));
    for (const p of s.players.filter(x => x.alive)) vote(s, p, 'nein');
  }
  assert.equal(s.tracker, 0, 'tracker reset by chaos');
  assert.equal(s.lastPresidentId, null, 'term limits forgotten');
  assert.equal(s.lastChancellorId, null);
  assert.equal(s.fascistEnacted, 1, 'chaos enacted the top tile (fascist)');
  assert.equal(s.records[s.records.length - 1].result, 'chaos');
  assert.equal(s.stage, 'nominate', 'new round after chaos');
});

t('Hitler Chancellor: win at F>=3, no win below, table learns the Chancellor is not Hitler', () => {
  const s = mk(5);
  s.fascistEnacted = 3;
  const h = hitler(s);
  // Force: set president to a liberal and nominate Hitler.
  const lib = liberals(s)[0];
  s.presidentId = lib.id;
  assert.ok(nominate(s, lib, h.id));
  for (const p of s.players) vote(s, p, 'ja');
  assert.equal(s.phase, 'results', 'Hitler elected Chancellor at F=3 ends the game');
  assert.equal(s.winner, 'fascist');
  assert.equal(s.winReason, 'hitler-chancellor');
  // Below 3: no win, legislation proceeds.
  const s2 = mk(5);
  s2.fascistEnacted = 2;
  const h2 = hitler(s2);
  const lib2 = liberals(s2)[0];
  s2.presidentId = lib2.id;
  assert.ok(nominate(s2, lib2, h2.id));
  for (const p of s2.players) vote(s2, p, 'ja');
  assert.equal(s2.phase, 'playing', 'Hitler Chancellor at F=2 does not end the game');
  assert.equal(s2.stage, 'presidentDiscard');
});

t('legislative session: draw 3, discard 1, enact 1; counts reconcile', () => {
  const s = mk(5);
  rigDeck(s, ['liberal', 'fascist', 'fascist', 'liberal', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal']);
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  assert.deepEqual(s.presidentHand, ['liberal', 'fascist', 'fascist'], 'president draws top 3');
  assert.equal(s.deck.length, 14);
  assert.ok(presidentDiscard(s, pres(s), 1), 'discard a fascist');
  assert.deepEqual(s.chancellorHand, ['liberal', 'fascist'], 'chancellor gets the other 2');
  assert.equal(s.discardPile.length, 1, 'discarded tile hidden in the pile');
  const chanc = byId(s, s.chancellorId);
  assert.ok(chancellorDiscard(s, chanc, 1), 'enact the liberal');
  assert.equal(s.liberalEnacted, 1);
  assert.equal(s.discardPile.length, 2);
  assert.equal(s.deck.length + s.discardPile.length + s.liberalEnacted + s.fascistEnacted, 17, '17 tiles accounted for');
  assert.equal(s.tracker, 0, 'enactment resets the tracker');
  assert.equal(s.stage, 'nominate', 'next round opens');
});

t('reshuffle: deck <3 at draw time shuffles discards in', () => {
  const s = mk(5);
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  // Only 2 tiles left in the deck, 5 in the discard pile.
  s.deck = ['liberal', 'fascist'];
  s.discardPile = ['fascist', 'liberal', 'fascist', 'liberal', 'fascist'];
  // The draw already happened (presidentHand set by elect); rig the
  // NEXT draw by forcing a fresh session draw path: simulate the
  // session, then check the deck was topped up at session end.
  legislate(s, ['liberal', 'liberal', 'liberal']);
  assert.ok(s.deck.length >= 3, 'deck topped up after the session');
  assert.equal(s.discardPile.length, 0, 'discard pile folded into the deck');
});

t('power table: all 3 boards grant the official powers 1→5', () => {
  const expected = {
    5: [null, null, 'peek', 'execute', 'execute'],
    6: [null, null, 'peek', 'execute', 'execute'],
    7: [null, 'investigate', 'special', 'execute', 'execute'],
    8: [null, 'investigate', 'special', 'execute', 'execute'],
    9: ['investigate', 'investigate', 'special', 'execute', 'execute'],
    10: ['investigate', 'investigate', 'special', 'execute', 'execute'],
  };
  for (let n = 5; n <= 10; n++) {
    for (let f = 1; f <= 5; f++) {
      assert.equal(powerFor(n, f), expected[n][f - 1], `${n}p F${f}`);
    }
    assert.deepEqual(POWER_TABLE[n], expected[n]);
  }
  assert.equal(powerFor(5, 0), null);
  assert.equal(powerFor(5, 6), null);
});

t('investigate: party only, Hitler reads Fascist, never twice, result secret', () => {
  const s = mk(7); // 7p board: F2 = investigate
  s.fascistEnacted = 1;
  const h = hitler(s);
  // Enact the 2nd fascist policy to trigger investigate.
  playRound(s, ['fascist', 'fascist', 'fascist']);
  assert.equal(s.fascistEnacted, 2);
  assert.equal(s.stage, 'power');
  assert.equal(s.pendingPower, 'investigate');
  const p = pres(s);
  assert.equal(usePower(s, p, 'investigate', p.id), false, 'cannot investigate self');
  assert.ok(usePower(s, p, 'investigate', h.id), 'investigate Hitler');
  assert.equal(s.investigations[p.id][h.id], 'fascist', 'Hitler reads Fascist, not his role');
  assert.ok(s.investigated.includes(h.id), 'target is public');
  assert.equal(s.stage, 'nominate', 'round advances after the power');
  // The result is visible to the investigating President only.
  assert.equal(privateState(s, p).investigations[h.id], 'fascist');
  const pub = JSON.stringify(publicState(s));
  assert.ok(!pub.includes('"party"'), 'no investigation party in public state');
  assert.equal(publicState(s).investigated.includes(h.id), true);
  // No double investigation of the same player, ever: the 9p board
  // grants investigate at both F1 and F2.
  const s2 = mk(9);
  playRound(s2, ['fascist', 'fascist', 'fascist']);
  assert.equal(s2.pendingPower, 'investigate', '9p F1 = investigate');
  const p2 = pres(s2);
  const target = s2.players.find(x => x.id !== p2.id);
  assert.ok(usePower(s2, p2, 'investigate', target.id), 'first investigation ok');
  playRound(s2, ['fascist', 'fascist', 'fascist']);
  assert.equal(s2.pendingPower, 'investigate', '9p F2 = investigate');
  const p3 = pres(s2);
  assert.equal(usePower(s2, p3, 'investigate', target.id), false, 'already investigated — refused');
  const other = s2.players.find(x => x.alive && x.id !== p3.id && !s2.investigated.includes(x.id));
  assert.ok(usePower(s2, p3, 'investigate', other.id), 'a fresh target is fine');
});

t('special election: any other living player, presidency returns to the caller', () => {
  const s = mk(7); // 7p board: F3 = special
  s.fascistEnacted = 2;
  const callerBefore = pres(s).id;
  playRound(s, ['fascist', 'fascist', 'fascist']);
  assert.equal(s.pendingPower, 'special');
  const caller = pres(s);
  assert.equal(caller.id, callerBefore, 'the enacting president holds the power');
  assert.equal(usePower(s, caller, 'special', caller.id), false, 'cannot pick self');
  const pick = s.players.find(p => p.alive && p.id !== caller.id);
  assert.ok(usePower(s, caller, 'special', pick.id));
  assert.equal(s.presidentId, pick.id, 'picked player is the next president');
  assert.equal(s.stage, 'nominate');
  // Play the special round, then the presidency must return to the
  // player LEFT of the caller (rotation resumes after the caller).
  playRound(s, ['liberal', 'liberal', 'liberal']);
  const idxCaller = s.players.findIndex(p => p.id === caller.id);
  let expected = null;
  for (let step = 1; step <= s.players.length; step++) {
    const cand = s.players[(idxCaller + step) % s.players.length];
    if (cand.alive) { expected = cand.id; break; }
  }
  assert.equal(s.presidentId, expected, 'presidency returns to the left of the caller');
});

t('policy peek: top 3 shown in order, deck unchanged', () => {
  const s = mk(5); // 5p board: F3 = peek
  s.fascistEnacted = 2;
  rigDeck(s, ['fascist', 'liberal', 'fascist', 'liberal', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal']);
  playRound(s, ['fascist', 'fascist', 'fascist']);
  assert.equal(s.pendingPower, 'peek');
  const p = pres(s);
  const before = [...s.deck];
  assert.ok(usePower(s, p, 'peek'));
  assert.deepEqual(s.deck, before, 'peek does not reorder the deck');
  const priv = privateState(s, p);
  assert.deepEqual(priv.lastPower.policies, before.slice(0, 3), 'president sees the top 3');
  // Nobody else sees the peek.
  for (const other of s.players.filter(x => x.id !== p.id)) {
    assert.equal(privateState(s, other).lastPower, null);
  }
  assert.ok(!JSON.stringify(publicState(s)).includes('"policies"'), 'no peek tiles in public state');
});

t('execution: non-Hitler dies silently, Hitler dies and Liberals win', () => {
  const s = mk(7); // 7p board: F4 = execute
  s.fascistEnacted = 3;
  playRound(s, ['fascist', 'fascist', 'fascist']);
  assert.equal(s.pendingPower, 'execute');
  const p = pres(s);
  // Execute a liberal who is not the sitting president.
  const l = liberals(s).find(x => x.id !== p.id);
  assert.equal(usePower(s, p, 'execute', p.id), false, 'cannot execute self');
  assert.ok(usePower(s, p, 'execute', l.id));
  assert.equal(l.alive, false, 'executed player is out');
  assert.equal(s.phase, 'playing', 'game continues after a non-Hitler execution');
  assert.equal(publicState(s).players.find(x => x.id === l.id).alive, false);
  assert.equal(publicState(s).players.find(x => x.id === l.id).role, null, 'no party/role revealed');
  assert.equal(eligibleChancellorIds(s).includes(l.id), false, 'dead cannot be nominated');
  assert.equal(vote(s, l, 'ja'), false, 'dead cannot vote (wrong stage anyway)');
  // Execute Hitler: Liberal win at once.
  const s2 = mk(7);
  s2.fascistEnacted = 3;
  const h2 = hitler(s2);
  playRound(s2, ['fascist', 'fascist', 'fascist']);
  const p2 = pres(s2);
  assert.ok(usePower(s2, p2, 'execute', h2.id));
  assert.equal(s2.phase, 'results');
  assert.equal(s2.winner, 'liberal');
  assert.equal(s2.winReason, 'hitler-executed');
});

t('veto: ask/agree/refuse, tracker+1, unavailable before 5F, one ask per session', () => {
  assert.equal(vetoAvailable(mk(5)), false);
  const s = mk(5);
  s.fascistEnacted = 5;
  assert.equal(vetoAvailable(s), true);
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  s.presidentHand = ['fascist', 'fascist', 'liberal'];
  assert.ok(presidentDiscard(s, pres(s), 2), 'pass FF to the chancellor');
  const chanc = byId(s, s.chancellorId);
  assert.ok(requestVeto(s, chanc), 'chancellor asks to veto');
  assert.equal(s.stage, 'veto');
  assert.equal(publicState(s).vetoRequested, true, 'veto ask is public');
  const p = pres(s);
  assert.ok(answerVeto(s, p, true), 'president agrees');
  assert.equal(s.tracker, 1, 'veto counts as an inactive government');
  assert.equal(s.fascistEnacted, 5, 'no policy enacted');
  assert.equal(s.discardPile.length, 3, 'president discard + both vetoed tiles in the pile');
  assert.equal(s.stage, 'nominate', 'presidency passes');
  // Refusal: the chancellor must enact.
  const s2 = mk(5);
  s2.fascistEnacted = 5;
  const c2 = eligibleChancellorIds(s2)[0];
  elect(s2, c2);
  s2.presidentHand = ['fascist', 'liberal', 'liberal'];
  assert.ok(presidentDiscard(s2, pres(s2), 0));
  const chanc2 = byId(s2, s2.chancellorId);
  assert.ok(requestVeto(s2, chanc2));
  assert.ok(answerVeto(s2, pres(s2), false), 'president refuses');
  assert.equal(s2.stage, 'chancellorDiscard', 'back to the chancellor');
  assert.equal(requestVeto(s2, chanc2), false, 'no second ask this session');
  assert.ok(chancellorDiscard(s2, chanc2, 0), 'chancellor enacts');
  assert.equal(s2.liberalEnacted, 1);
});

t('veto into chaos: veto at tracker 2 top-decks a policy', () => {
  const s = mk(5);
  s.fascistEnacted = 5;
  s.tracker = 2;
  // Deck rigged so the top tile AFTER the first session draw is
  // Liberal (index 3): the first draw takes the first 3 tiles.
  rigDeck(s, ['fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist']);
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  s.presidentHand = ['fascist', 'fascist', 'liberal'];
  assert.ok(presidentDiscard(s, pres(s), 2));
  const chanc = byId(s, s.chancellorId);
  assert.ok(requestVeto(s, chanc));
  assert.ok(answerVeto(s, pres(s), true));
  assert.equal(s.tracker, 0, 'chaos resets the tracker');
  assert.equal(s.liberalEnacted, 1, 'chaos enacted the top tile (liberal)');
  assert.equal(s.records[s.records.length - 1].result, 'chaos');
});

t('win by policies: 5th Liberal → Liberals; 6th Fascist → Fascists', () => {
  const s = mk(5);
  s.liberalEnacted = 4;
  playRound(s, ['liberal', 'liberal', 'liberal']);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'liberal');
  assert.equal(s.winReason, 'liberal-policies');
  const s2 = mk(5);
  s2.fascistEnacted = 5;
  // The 6th fascist enactment grants no power — the game ends first.
  playRound(s2, ['fascist', 'fascist', 'fascist']);
  assert.equal(s2.phase, 'results');
  assert.equal(s2.winner, 'fascist');
  assert.equal(s2.winReason, 'fascist-policies');
});

t('leak: publicState never carries roles, hands, ballots, investigations or peek tiles', () => {
  const s = mk(7);
  rigDeck(s, ['fascist', 'liberal', 'fascist', 'liberal', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal', 'fascist', 'liberal']);
  const stages = [];
  // Walk a full game: nominate → vote → discard → enact → power.
  const cand = eligibleChancellorIds(s)[0];
  assert.ok(nominate(s, pres(s), cand));
  stages.push('vote-open');
  // A ballot in flight: public state shows the count, never the choice.
  vote(s, s.players[0], 'ja');
  const pubMid = publicState(s);
  assert.equal(pubMid.votesCast, 1);
  assert.deepEqual(pubMid.votedIds, [s.players[0].id]);
  assert.equal('votes' in pubMid, false, 'no live votes map in public state');
  for (const p of s.players.slice(1)) vote(s, p, 'ja');
  stages.push('presidentDiscard');
  const pubDraw = publicState(s);
  assert.equal('presidentHand' in pubDraw, false);
  assert.ok(!('presidentHand' in pubDraw) && !('deck' in pubDraw) && !('discardPile' in pubDraw));
  assert.ok(pubDraw.players.every(p => p.role === null), 'roles hidden mid-game');
  s.presidentHand = ['fascist', 'fascist', 'liberal'];
  assert.ok(presidentDiscard(s, pres(s), 2));
  stages.push('chancellorDiscard');
  const pubChanc = publicState(s);
  assert.equal('chancellorHand' in pubChanc, false);
  assert.equal('passedPolicies' in pubChanc, false);
  const chanc = byId(s, s.chancellorId);
  assert.ok(chancellorDiscard(s, chanc, 0));
  // F1 on the 7p board grants no power → next round.
  assert.equal(s.stage, 'nominate');
  // Private hands reach only their owner.
  const s2 = mk(5);
  const c2 = eligibleChancellorIds(s2)[0];
  elect(s2, c2);
  const p2 = pres(s2);
  assert.equal(privateState(s2, p2).presidentHand.length, 3, 'president sees the 3 tiles');
  for (const other of s2.players.filter(x => x.id !== p2.id)) {
    assert.deepEqual(privateState(s2, other).presidentHand, [], 'others see no tiles');
    assert.deepEqual(privateState(s2, other).chancellorHand, []);
  }
  assert.ok(stages.length >= 3, 'walked the stages');
});

t('autoStep: every stage has a sensible default and the game never stalls', () => {
  const s = mk(5);
  autoStep(s, rng0);
  assert.equal(s.stage, 'vote', 'auto-nominate picks someone');
  autoStep(s, rng0);
  assert.equal(s.stage, 'presidentDiscard', 'auto-vote is Ja');
  autoStep(s, rng0);
  assert.equal(s.stage, 'chancellorDiscard', 'auto president discard');
  autoStep(s, rng0);
  assert.ok(['nominate', 'power'].includes(s.stage), 'auto chancellor discard enacts');
  // Power defaults.
  const s2 = mk(7);
  s2.fascistEnacted = 1;
  playRound(s2, ['fascist', 'fascist', 'fascist']);
  assert.equal(s2.pendingPower, 'investigate');
  autoStep(s2, rng0);
  assert.equal(s2.stage, 'nominate', 'auto investigate picks someone');
  assert.equal(s2.investigated.length, 1);
  const s3 = mk(7);
  s3.fascistEnacted = 3;
  playRound(s3, ['fascist', 'fascist', 'fascist']);
  assert.equal(s3.pendingPower, 'execute');
  autoStep(s3, rng0);
  assert.ok(s3.players.some(p => !p.alive), 'auto execution kills someone');
  const s4 = mk(5);
  s4.fascistEnacted = 2;
  playRound(s4, ['fascist', 'fascist', 'fascist']);
  assert.equal(s4.pendingPower, 'peek');
  autoStep(s4, rng0);
  assert.equal(s4.stage, 'nominate', 'auto peek completes');
});

t('markVoted: a disconnected player votes Ja and the vote resolves', () => {
  const s = mk(5);
  const cand = eligibleChancellorIds(s)[0];
  assert.ok(nominate(s, pres(s), cand));
  const idle = s.players[1];
  for (const p of s.players.filter(x => x.id !== idle.id)) vote(s, p, 'ja');
  assert.equal(s.stage, 'vote', 'one ballot still open');
  markVoted(s, idle.id);
  assert.equal(s.stage, 'presidentDiscard', 'vote resolved on the default Ja');
});

t('suspicion scores: a Fascist enactment implicates its government', () => {
  const s = mk(5);
  const before = suspicionScores(s);
  assert.ok([...before.values()].every(v => v === 0));
  const govPres = pres(s).id;
  const cand = eligibleChancellorIds(s)[0];
  elect(s, cand);
  legislate(s, ['fascist', 'fascist', 'fascist']);
  const after = suspicionScores(s);
  assert.ok(after.get(govPres) > 0, 'president implicated');
  assert.ok(after.get(cand) > 0, 'chancellor implicated');
  assert.ok(after.get(govPres) > (after.get('p4') ?? 0), 'government more suspect than bystanders');
});

t('full scripted game: 5 Liberal enactments win for the Liberals', () => {
  const s = mk(5);
  for (let i = 0; i < 5; i++) {
    assert.equal(playRound(s, ['liberal', 'liberal', 'liberal']), 'liberal', `round ${i + 1} enacts Liberal`);
    if (i < 4) assert.equal(s.phase, 'playing');
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'liberal');
  assert.equal(s.winReason, 'liberal-policies');
  assert.equal(s.records.length, 5);
  assert.ok(s.records.every(r => r.result === 'passed' && r.enacted === 'liberal'));
});

t('full scripted game: Hitler as Chancellor at F=3 is the Fascist win', () => {
  const s = mk(5);
  // Rig roles so the president is a liberal and Hitler is nominatable.
  rigRoles(s, ['liberal', 'liberal', 'liberal', 'fascist', 'hitler']);
  s.presidentId = 'p0';
  for (let i = 0; i < 3; i++) playRound(s, ['fascist', 'fascist', 'fascist']);
  assert.equal(s.fascistEnacted, 3);
  // The 5p board: F3 is a peek — resolve it before the next round.
  assert.equal(s.pendingPower, 'peek');
  assert.ok(usePower(s, pres(s), 'peek'));
  assert.equal(s.stage, 'nominate');
  // Nominate Hitler (p4) as Chancellor and elect.
  assert.ok(nominate(s, pres(s), 'p4'));
  for (const p of s.players) vote(s, p, 'ja');
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'fascist');
  assert.equal(s.winReason, 'hitler-chancellor');
});

t('addBot fills seats to 10 and counts toward the minimum', () => {
  const s = createGame('X');
  s.players.push(mkPlayer('p0'));
  for (let i = 0; i < 4; i++) assert.ok(addBot(s, rng0));
  assert.equal(s.players.length, 5);
  assert.equal(startError(s), null);
  for (let i = 0; i < 5; i++) assert.ok(addBot(s, rng0));
  assert.equal(s.players.length, 10);
  assert.equal(addBot(s, rng0), null, 'room full at 10');
});

console.log(`\n${n} tests, ${process.exitCode ? 'FAILURES' : 'all passed'}`);
