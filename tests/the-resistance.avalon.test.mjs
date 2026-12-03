// Avalon mode tests: night-information matrix, assassination,
// config guards, bot knowledge honesty, full bot games.
// Run: esbuild games/the-resistance/logic.ts + bots.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, proposeTeam, vote, playMission, autoStep,
  publicState, privateState, markAssassination, assassinate,
  setAvalonOption, normalizeAvalon, defaultAvalon, avalonDeck,
  knownEvilIds, percivalPairIds, merlinLikelihood, autoAssassinationPick,
  assassinOf, merlinOf, teamSizeFor, ROLE_TABLE,
} from '../games/the-resistance/logic.mjs';
import { botProposeTeam, botVote, botMissionCard, botAssassinationMark, botAssassinate } from '../games/the-resistance/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const mkRng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const mkPlayer = (id, isBot = false) => ({ id, name: id, isHost: id === 'p0', connected: true, role: null, character: null, isBot });
const mk = (count = 5, avalon = null, seed = 7) => {
  const s = createGame('ABCDE');
  s.config.mode = 'avalon';
  if (avalon) s.config.avalon = { ...s.config.avalon, ...avalon };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
  startGame(s, mkRng(seed));
  return s;
};
const byChar = (s, c) => s.players.find(p => p.character === c);
const leader = (s) => s.players.find(p => p.id === s.leaderId);
// Drive Good to 3 successful missions with scripted clean teams.
const goodWins3 = (s) => {
  const rng = mkRng(3);
  let guard = 0;
  while (s.stage !== 'assassination' && s.phase === 'playing' && guard++ < 40) {
    if (s.stage === 'propose') {
      const size = teamSizeFor(s.players.length, s.missionIndex);
      const good = s.players.filter(p => p.role === 'resistance').map(p => p.id);
      const team = good.slice(0, size);
      assert.equal(proposeTeam(s, leader(s), team, rng), true, 'clean propose');
    } else if (s.stage === 'vote') {
      for (const p of s.players) vote(s, p, 'approve', rng);
    } else if (s.stage === 'mission') {
      for (const id of [...s.proposedTeam]) {
        const p = s.players.find(x => x.id === id);
        playMission(s, p, 'success', rng);
      }
    }
  }
  assert.equal(s.stage, 'assassination', 'reached assassination');
};

t('avalonDeck: Merlin + Assassin always, optionals replace same-side seats', () => {
  for (const count of [5, 6, 7, 8, 9, 10]) {
    const deck = avalonDeck(count, defaultAvalon(count));
    const [nGood, nEvil] = ROLE_TABLE[count];
    assert.equal(deck.length, count, `${count}p deck size`);
    assert.equal(deck.filter(c => c === 'merlin').length, 1);
    assert.equal(deck.filter(c => c === 'assassin').length, 1);
    const good = deck.filter(c => ['merlin', 'percival', 'servant'].includes(c)).length;
    assert.equal(good, nGood, `${count}p good seats`);
    assert.equal(count - good, nEvil, `${count}p evil seats`);
  }
  const bare = avalonDeck(7, { percival: false, morgana: false, mordred: false, oberon: false });
  assert.deepEqual([...bare].sort(), ['assassin', 'merlin', 'minion', 'minion', 'servant', 'servant', 'servant']);
});

t('startGame avalon: characters dealt, role mirrors side, base mode untouched', () => {
  const s = mk(7);
  assert.ok(byChar(s, 'merlin') && byChar(s, 'assassin'));
  for (const p of s.players) {
    assert.ok(p.character, `${p.id} has character`);
    const evil = ['assassin', 'morgana', 'mordred', 'oberon', 'minion'].includes(p.character);
    assert.equal(p.role, evil ? 'spy' : 'resistance', `${p.id} role mirrors ${p.character}`);
  }
  const b = createGame('ABCDE');
  for (let i = 0; i < 5; i++) b.players.push(mkPlayer('p' + i));
  startGame(b, mkRng(1));
  assert.ok(b.players.every(p => p.character === null), 'base mode deals no characters');
});

t('night matrix: Merlin sees Evil except Mordred, Oberon included', () => {
  const s = mk(10, { percival: true, morgana: true, mordred: true, oberon: true });
  const merlin = byChar(s, 'merlin');
  const seen = privateState(s, merlin).seenEvilIds;
  const evilIds = s.players.filter(p => p.role === 'spy').map(p => p.id);
  assert.deepEqual([...seen].sort(), evilIds.filter(id => id !== byChar(s, 'mordred').id).sort());
  assert.ok(seen.includes(byChar(s, 'oberon').id), 'Merlin sees Oberon');
  assert.ok(!seen.includes(byChar(s, 'mordred').id), 'Merlin blind to Mordred');
  assert.deepEqual(privateState(s, merlin).fellowSpies, [], 'Merlin is not Evil');
});

t('night matrix: Evil sees fellow Evil except Oberon, never their characters', () => {
  const s = mk(10, { percival: true, morgana: true, mordred: true, oberon: true });
  const oberon = byChar(s, 'oberon');
  for (const p of s.players.filter(x => x.role === 'spy' && x.character !== 'oberon')) {
    const priv = privateState(s, p);
    const expect = s.players.filter(x => x.role === 'spy' && x.character !== 'oberon' && x.id !== p.id).map(x => x.id);
    assert.deepEqual([...priv.fellowSpies].sort(), expect.sort(), `${p.character} fellows`);
    assert.ok(!priv.fellowSpies.includes(oberon.id), 'Oberon hidden from Evil');
    assert.deepEqual(priv.seenEvilIds, [], 'only Merlin gets seenEvilIds');
    // privateState carries ids only — no character of any teammate
    // (myCharacter is the player's OWN card and legitimately present)
    const { myCharacter, ...rest } = priv;
    assert.equal(myCharacter, p.character);
    assert.ok(!JSON.stringify(rest).includes('mordred') && !JSON.stringify(rest).includes('morgana'),
      `${p.character} priv leaks no teammate character`);
  }
  const oPriv = privateState(s, oberon);
  assert.deepEqual(oPriv.fellowSpies, [], 'Oberon knows nobody');
  assert.deepEqual(knownEvilIds(s, oberon), [oberon.id], 'Oberon knows only itself');
});

t('night matrix: Percival pair unlabelled; without Morgana sees Merlin alone', () => {
  const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: false });
  const percival = byChar(s, 'percival');
  const pair = privateState(s, percival).percivalPair;
  assert.deepEqual([...pair].sort(), [byChar(s, 'merlin').id, byChar(s, 'morgana').id].sort());
  assert.deepEqual(pair, s.players.filter(p => pair.includes(p.id)).map(p => p.id), 'pair in seat order');
  assert.deepEqual(privateState(s, percival).seenEvilIds, [], 'Percival gets no Evil list');
  const s2 = mk(7, { percival: true, morgana: false, mordred: true, oberon: false });
  assert.deepEqual(privateState(s2, byChar(s2, 'percival')).percivalPair, [byChar(s2, 'merlin').id],
    'no Morgana -> Merlin alone');
  const servant = byChar(s, 'servant');
  if (servant) {
    const priv = privateState(s, servant);
    assert.deepEqual(priv.seenEvilIds, []); assert.deepEqual(priv.percivalPair, []); assert.deepEqual(priv.fellowSpies, []);
  }
});

t('night matrix holds for every toggle combo at every headcount', () => {
  const combos = [];
  for (const percival of [false, true]) for (const morgana of [false, true])
    for (const mordred of [false, true]) for (const oberon of [false, true])
      combos.push({ percival, morgana, mordred, oberon });
  for (const count of [5, 6, 7, 8, 9, 10]) {
    for (const combo of combos) {
      const s = mk(count, combo, count * 31 + combos.indexOf(combo));
      const norm = normalizeAvalon(count, combo);
      assert.deepEqual(s.config.avalon, norm, `${count}p normalized`);
      const merlin = byChar(s, 'merlin');
      assert.ok(merlin && byChar(s, 'assassin'), `${count}p merlin+assassin present`);
      const seen = new Set(privateState(s, merlin).seenEvilIds);
      for (const p of s.players) {
        if (p.role === 'spy' && p.character !== 'mordred') assert.ok(seen.has(p.id), `merlin sees ${p.character}`);
        if (p.character === 'mordred') assert.ok(!seen.has(p.id), 'merlin blind to mordred');
      }
      if (norm.percival) {
        const pair = percivalPairIds(s, byChar(s, 'percival'));
        assert.ok(pair.includes(merlin.id), 'pair contains merlin');
        assert.equal(pair.length, norm.morgana ? 2 : 1, 'pair size follows morgana');
      }
      // publicState leak check in every combo: config option keys are
      // public lobby settings, but no player's character/role may ride
      const pubObj = publicState(s);
      assert.ok(pubObj.players.every(p => p.character === null && p.role === null),
        `publicState leaks a role at ${count}p ${JSON.stringify(combo)}`);
      const pub = JSON.stringify(pubObj);
      for (const c of ['merlin', 'assassin', 'percival', 'morgana', 'mordred', 'oberon', 'servant', 'minion'])
        assert.ok(!pub.includes(`"character":"${c}"`), `publicState leaks character ${c} at ${count}p`);
    }
  }
});

t('config guards: evil slot limit and the 5-player Percival pairing', () => {
  const s6 = createGame('ABCDE');
  s6.config.mode = 'avalon';
  for (let i = 0; i < 6; i++) s6.players.push(mkPlayer('p' + i));
  s6.config.avalon = { percival: true, morgana: true, mordred: false, oberon: false };
  assert.equal(setAvalonOption(s6, 'oberon', true), false, '6p: second optional Evil refused (1 slot)');
  assert.equal(s6.config.avalon.oberon, false);
  assert.equal(setAvalonOption(s6, 'morgana', false), true);
  assert.equal(setAvalonOption(s6, 'oberon', true), true, 'slot freed -> Oberon allowed');
  const s5 = createGame('ABCDE');
  s5.config.mode = 'avalon';
  for (let i = 0; i < 5; i++) s5.players.push(mkPlayer('p' + i));
  s5.config.avalon = { percival: false, morgana: false, mordred: false, oberon: true };
  assert.equal(setAvalonOption(s5, 'percival', true), true);
  assert.equal(s5.config.avalon.morgana, true, '5p Percival auto-enables Morgana');
  assert.equal(s5.config.avalon.oberon, false, 'Oberon swapped out of the single slot');
  assert.equal(setAvalonOption(s5, 'morgana', false), false, 'cannot drop the last pairing character at 5p');
  assert.deepEqual(normalizeAvalon(6, { percival: true, morgana: true, mordred: true, oberon: true }),
    { percival: true, morgana: true, mordred: false, oberon: false }, 'normalize drops over-slot Evil');
});

t('assassination: hit steals the game for Evil', () => {
  const s = mk(5);
  goodWins3(s);
  const assassin = assassinOf(s);
  assert.equal(s.phase, 'playing');
  assert.equal(assassinate(s, assassin, merlinOf(s).id), true);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'spies');
  assert.equal(s.winReason, 'assassination-hit');
  assert.equal(publicState(s).assassination.hit, true);
});

t('assassination: miss (incl. shooting Oberon) wins for Good', () => {
  const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: true });
  goodWins3(s);
  const assassin = assassinOf(s);
  assert.equal(assassinate(s, assassin, byChar(s, 'oberon').id), true, 'Oberon is a legal target');
  assert.equal(s.winner, 'resistance');
  assert.equal(s.winReason, 'assassination-miss');
  const s2 = mk(5);
  goodWins3(s2);
  const servant = s2.players.find(p => p.role === 'resistance' && p.character !== 'merlin');
  assert.equal(assassinate(s2, assassinOf(s2), servant.id), true);
  assert.equal(s2.winner, 'resistance');
});

t('assassination guards: only the Assassin, never self, only in the stage', () => {
  const s = mk(5);
  const assassin = assassinOf(s);
  assert.equal(assassinate(s, assassin, merlinOf(s).id), false, 'no shot before 3 successes');
  goodWins3(s);
  const otherEvil = s.players.find(p => p.role === 'spy' && p.character !== 'assassin');
  assert.equal(assassinate(s, otherEvil, merlinOf(s).id), false, 'only the Assassin shoots');
  assert.equal(assassinate(s, assassin, assassin.id), false, 'no self-shot');
  assert.equal(assassinate(s, assassin, 'nobody'), false, 'target must exist');
  assert.equal(s.stage, 'assassination', 'failed shots change nothing');
});

t('assassination publicState: Assassin public, no character/side/marks leak', () => {
  const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: true });
  goodWins3(s);
  const pub = publicState(s);
  assert.equal(pub.assassination.assassinId, assassinOf(s).id, 'assassin steps forward');
  assert.equal(pub.assassination.targetId, null);
  assert.equal(pub.assassination.hit, null);
  const raw = JSON.stringify(pub);
  for (const c of ['merlin', 'percival', 'morgana', 'oberon', 'servant', 'minion'])
    assert.ok(!raw.includes(`"character":"${c}"`), `leak: ${c}`);
  assert.ok(!raw.includes('"role":"spy"') && !raw.includes('"role":"resistance"'), 'leak: role value');
  assert.ok(pub.players.every(p => p.role === null && p.character === null), 'no roles in assassination publicState');
  // grid = everyone except the Assassin (UI derives it from assassinId)
  assert.equal(pub.players.filter(p => p.id !== pub.assassination.assassinId).length, 6);
});

t('marks: Evil-only, anonymous counts, toggle off, Assassin unmarkable', () => {
  const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: true });
  goodWins3(s);
  const assassin = assassinOf(s);
  const morgana = byChar(s, 'morgana');
  const oberon = byChar(s, 'oberon');
  const merlin = merlinOf(s);
  assert.equal(markAssassination(s, merlin, morgana.id), false, 'Good cannot mark');
  assert.equal(markAssassination(s, morgana, assassin.id), false, 'Assassin cannot be marked');
  assert.equal(markAssassination(s, morgana, merlin.id), true);
  assert.equal(markAssassination(s, oberon, merlin.id), true, 'Oberon may mark');
  const aPriv = privateState(s, assassin);
  assert.equal(aPriv.evilMarks[merlin.id], 2, 'assassin sees anonymous count 2');
  assert.equal(privateState(s, morgana).myMark, merlin.id);
  assert.deepEqual(privateState(s, merlin).evilMarks, {}, 'Good sees no marks');
  assert.ok(!JSON.stringify(publicState(s)).includes('evilMarks'), 'marks never public');
  assert.equal(markAssassination(s, morgana, merlin.id), true, 'toggle off');
  assert.equal(privateState(s, assassin).evilMarks[merlin.id], 1);
});

t('timeout default: autoStep shoots the most Merlin-like candidate', () => {
  const s = mk(5);
  goodWins3(s);
  autoStep(s, mkRng(11));
  assert.equal(s.phase, 'results', 'timeout resolves the game');
  assert.ok(s.winReason === 'assassination-hit' || s.winReason === 'assassination-miss');
  assert.ok(s.assassination.targetId && s.assassination.targetId !== assassinOf(s).id);
  const pick = autoAssassinationPick(mk(5), mkRng(2));
  assert.ok(pick, 'pick exists pre-assassination too (pure helper)');
});

t('merlinLikelihood: rejecting a failed team reads Merlin-like', () => {
  const s = mk(5);
  // script: mission 1 team includes an Evil who fails it; Merlin rejects
  const rng = mkRng(5);
  const evil = s.players.find(p => p.role === 'spy');
  const merlin = merlinOf(s);
  const team = [evil.id, s.players.find(p => p.role === 'resistance' && p.id !== merlin.id).id];
  assert.equal(proposeTeam(s, leader(s), team, rng), true);
  for (const p of s.players) vote(s, p, p.id === merlin.id ? 'reject' : 'approve', rng);
  assert.equal(s.stage, 'mission');
  playMission(s, evil, 'fail', rng);
  const other = s.players.find(p => p.id === team[1]);
  playMission(s, other, 'success', rng);
  const like = merlinLikelihood(s);
  assert.ok((like.get(merlin.id) ?? 0) > (like.get(evil.id) ?? 0), 'merlin outscores the saboteur');
});

t('no assassination after Evil mission win or 5 rejections', () => {
  const s = mk(5);
  const rng = mkRng(4);
  // 5 rejections in mission 1 -> Evil wins, no assassination
  for (let i = 0; i < 5; i++) {
    const size = teamSizeFor(5, 0);
    assert.equal(proposeTeam(s, leader(s), s.players.slice(0, size).map(p => p.id), rng), true);
    for (const p of s.players) vote(s, p, 'reject', rng);
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 'spies');
  assert.equal(s.winReason, 'rejects');
  assert.equal(s.assassination.targetId, null);
});

/* ---------- bot knowledge honesty ---------- */

t('bot leak test: Oberon decisions ignore which other player is Evil', () => {
  const build = (evilSeat) => {
    const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: true }, 21);
    // re-deal deterministically: fix Oberon at p0, move Assassin+Morgana
    s.players.forEach(p => { p.character = 'servant'; p.role = 'resistance'; });
    const set = (i, c, r) => { s.players[i].character = c; s.players[i].role = r; };
    set(0, 'oberon', 'spy'); set(1, 'merlin', 'resistance'); set(2, 'percival', 'resistance');
    set(evilSeat, 'assassin', 'spy'); set(evilSeat === 3 ? 4 : 3, 'morgana', 'spy');
    s.stage = 'vote'; s.proposedTeam = ['p1', 'p2']; s.leaderId = 'p1';
    return s;
  };
  const a = build(3); const b = build(5);
  const oberonA = a.players[0]; const oberonB = b.players[0];
  assert.equal(botVote(a, oberonA, mkRng(9)), botVote(b, oberonB, mkRng(9)), 'oberon vote invariant');
  a.stage = 'propose'; b.stage = 'propose';
  assert.deepEqual(botProposeTeam(a, oberonA, mkRng(9)), botProposeTeam(b, oberonB, mkRng(9)), 'oberon proposal invariant');
});

t('bot leak test: Merlin decisions ignore Mordred seat; Percival ignores pair swap', () => {
  const build = (mordredSeat, swapPair) => {
    const s = mk(8, { percival: true, morgana: true, mordred: true, oberon: false }, 33);
    s.players.forEach(p => { p.character = 'servant'; p.role = 'resistance'; });
    const set = (i, c, r) => { s.players[i].character = c; s.players[i].role = r; };
    set(0, 'merlin', 'resistance'); set(1, 'percival', 'resistance');
    set(2, 'assassin', 'spy'); set(swapPair ? 0 : 3, swapPair ? 'morgana' : 'morgana', 'spy');
    if (swapPair) { set(0, 'morgana', 'spy'); set(3, 'merlin', 'resistance'); }
    set(mordredSeat, 'mordred', 'spy');
    s.stage = 'vote'; s.proposedTeam = ['p4', 'p5', 'p6']; s.leaderId = 'p4'; s.missionIndex = 1;
    return s;
  };
  const a = build(5, false); const b = build(6, false);
  assert.equal(botVote(a, a.players[0], mkRng(4)), botVote(b, b.players[0], mkRng(4)), 'merlin vote ignores mordred seat');
  const c = build(5, false); const d = build(5, true);
  assert.equal(botVote(c, c.players[1], mkRng(4)), botVote(d, d.players[1], mkRng(4)), 'percival vote ignores pair swap');
});

t('bot assassination: Assassin bot never shoots known Evil, can miss on Oberon', () => {
  let oberonShots = 0; let games = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = mk(7, { percival: true, morgana: true, mordred: false, oberon: true }, seed * 7);
    goodWins3(s);
    const assassin = assassinOf(s);
    const known = new Set(knownEvilIds(s, assassin));
    for (const p of s.players) {
      if (p.role === 'spy' && p.character !== 'assassin') {
        const mark = botAssassinationMark(s, p, mkRng(seed));
        if (mark) markAssassination(s, p, mark);
      }
    }
    const pick = botAssassinate(s, assassin, mkRng(seed * 3));
    assert.ok(pick, 'assassin bot picks');
    assert.ok(!known.has(pick), 'never shoots known Evil');
    assert.notEqual(pick, assassin.id);
    if (s.players.find(p => p.id === pick).character === 'oberon') oberonShots++;
    games++;
  }
  assert.equal(games, 60);
  console.log(`  (assassin bot shot Oberon in ${oberonShots}/60 scripted games — legal misses)`);
});

t('full Avalon bot games finish at every headcount with default combos', () => {
  let good = 0; let evil = 0; let assassinations = 0;
  for (const count of [5, 6, 7, 8, 9, 10]) {
    for (let seed = 1; seed <= 12; seed++) {
      const s = mk(count, null, count * 100 + seed);
      const rng = mkRng(count * 1000 + seed);
      let guard = 0;
      while (s.phase === 'playing' && guard++ < 600) {
        if (s.stage === 'propose') {
          const l = leader(s);
          assert.equal(proposeTeam(s, l, botProposeTeam(s, l, rng), rng), true, `propose ${count}p`);
        } else if (s.stage === 'vote') {
          for (const p of s.players) if (!s.votes[p.id]) vote(s, p, botVote(s, p, rng), rng);
        } else if (s.stage === 'mission') {
          for (const id of [...s.proposedTeam]) {
            const p = s.players.find(x => x.id === id);
            if (!s.missionPlays[id]) playMission(s, p, botMissionCard(s, p, rng), rng);
          }
        } else if (s.stage === 'assassination') {
          assassinations++;
          for (const p of s.players) {
            if (p.role === 'spy' && p.character !== 'assassin') {
              const mark = botAssassinationMark(s, p, rng);
              if (mark) markAssassination(s, p, mark);
            }
          }
          const assassin = assassinOf(s);
          assert.equal(assassinate(s, assassin, botAssassinate(s, assassin, rng)), true);
        }
      }
      assert.equal(s.phase, 'results', `${count}p seed ${seed} finished (guard ${guard})`);
      assert.ok(s.winner === 'resistance' || s.winner === 'spies');
      if (s.winner === 'resistance') good++; else evil++;
    }
  }
  console.log(`  (72 bot games: Good ${good} / Evil ${evil}, assassinations ${assassinations})`);
  assert.ok(good > 0 && evil > 0, 'both sides win some bot games (no degenerate lock)');
});

console.log(`\n${n} avalon tests done`);
