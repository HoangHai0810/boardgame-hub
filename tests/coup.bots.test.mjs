// Coup bot brains + full bot games.
// Run: esbuild games/coup/logic.ts + bots.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, declareAction, respond, respondBlockWindow,
  respondBlock, chooseLose, chooseExchange, markPassed, canBlock,
  addBot, removeBot, publicState, ACTION_CHAR, MAX_PLAYERS,
} from '../games/coup/logic.mjs';
import {
  createBotMemory, updateBotMemory, copiesLeft, suspicionScore,
  botDeclare, botRespond, botBlock, botChallengeBlock, botChooseLose, botChooseExchange,
} from '../games/coup/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng stream (mulberry32) so bot games are reproducible.
const mkRng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const rng0 = () => 0;
const mkPlayer = (id, isBot = false) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], revealed: [], coins: 0, eliminated: false, isBot });
const mk = (count = 4, seed = 7) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i > 0));
  startGame(s, mkRng(seed));
  return s;
};
const give = (s, playerId, kinds) => {
  const p = s.players.find(x => x.id === playerId);
  p.hand = kinds.map((kind, i) => ({ id: `${kind}-t${i}`, kind }));
  return p;
};
const setCoins = (s, playerId, coins) => { s.players.find(x => x.id === playerId).coins = coins; };
const setTurn = (s, playerId) => { s.turn = playerId; s.pending = null; };
const byId = (s, id) => s.players.find(p => p.id === id);
// Independent copies-left (the test's own ledger, not the bot's):
// 3 copies − publicly revealed − the bot's own hand.
const copiesLeftIndependent = (s, bot, char) =>
  3 - s.players.reduce((k, p) => k + p.revealed.filter(c => c.kind === char).length, 0)
    - bot.hand.filter(c => c.kind === char).length;

t('addBot fills seats up to MAX_PLAYERS and removeBot only removes bots', () => {
  const s = createGame('ABCDE');
  s.players.push(mkPlayer('p0'));
  for (let i = 0; i < MAX_PLAYERS - 1; i++) assert.ok(addBot(s, mkRng(i + 1)), `bot ${i}`);
  assert.equal(addBot(s, mkRng(99)), null, 'room full');
  assert.equal(s.players.length, MAX_PLAYERS);
  const bot = s.players.find(p => p.isBot);
  assert.equal(removeBot(s, 'p0'), false, 'humans are not removable as bots');
  assert.equal(removeBot(s, bot.id), true);
  assert.equal(s.players.length, MAX_PLAYERS - 1);
  const names = new Set(s.players.map(p => p.name));
  assert.equal(names.size, s.players.length, 'bot names unique');
  assert.ok(s.players.filter(p => p.isBot).every(p => p.connected), 'bots always connected');
});

t('publicState badges bots without leaking hands', () => {
  const s = mk(4);
  const pub = publicState(s);
  assert.equal(pub.players[0].isBot, false);
  assert.equal(pub.players[1].isBot, true);
  assert.ok(pub.players.every(p => p.handCount === 2 && !('hand' in p)), 'hands hidden');
});

/* ---- simulation harness: bots play through the real logic ---- */
function simulate(s, { rng, mem, scriptedId = null, maxSteps = 600, onBotClaim = null }) {
  let steps = 0, rejected = 0;
  const step = (ok) => { steps++; if (!ok) rejected++; updateBotMemory(mem, s); };
  const checkClaim = (bot, char) => {
    if (!char || !onBotClaim) return;
    onBotClaim(s, bot, char);
  };
  // The host schedules bot responses in parallel with random delays,
  // so the challenge/block race order is random — shuffle responders
  // here to model that instead of seat order.
  const shuffledPlayers = () => {
    const arr = [...s.players];
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  };
  while (s.phase === 'playing' && steps < maxSteps) {
    const pending = s.pending;
    if (!pending) {
      const actor = byId(s, s.turn);
      if (!actor) { rejected++; break; }
      if (actor.id === scriptedId) {
        if (actor.coins >= 7) {
          const target = s.players.filter(p => !p.eliminated && p.id !== actor.id).sort((a, b) => b.coins - a.coins)[0];
          step(declareAction(s, actor, 'coup', target?.id, rng));
        } else step(declareAction(s, actor, 'income', undefined, rng));
      } else {
        const d = botDeclare(s, actor, mem, rng);
        checkClaim(actor, ACTION_CHAR[d.kind]);
        step(declareAction(s, actor, d.kind, d.targetId, rng));
      }
    } else if (pending.stage === 'respond') {
      let acted = false;
      for (const p of shuffledPlayers()) {
        if (s.pending?.stage !== 'respond') break;
        if (p.eliminated || p.id === pending.action.actorId || pending.passed.includes(p.id)) continue;
        if (p.id === scriptedId) { step(respond(s, p, 'pass', undefined, rng)); acted = true; continue; }
        if (botRespond(s, p, mem, rng) === 'challenge') step(respond(s, p, 'challenge', undefined, rng));
        else {
          const bc = botBlock(s, p, mem, rng);
          if (bc) checkClaim(p, bc);
          step(bc ? respond(s, p, 'block', bc, rng) : respond(s, p, 'pass', undefined, rng));
        }
        acted = true;
      }
      if (!acted) { rejected++; break; }
    } else if (pending.stage === 'blockWindow') {
      let acted = false;
      for (const p of shuffledPlayers()) {
        if (s.pending?.stage !== 'blockWindow') break;
        if (p.eliminated || p.id === pending.action.actorId || pending.passed.includes(p.id)) continue;
        if (!canBlock(s, p, pending.action)) continue;
        if (p.id === scriptedId) { step(respondBlockWindow(s, p, 'pass', undefined, rng)); acted = true; continue; }
        const bc = botBlock(s, p, mem, rng);
        if (bc) checkClaim(p, bc);
        step(bc ? respondBlockWindow(s, p, 'block', bc, rng) : respondBlockWindow(s, p, 'pass', undefined, rng));
        acted = true;
      }
      if (!acted) {
        for (const p of s.players) if (canBlock(s, p, pending.action)) markPassed(s, p.id, rng);
        updateBotMemory(mem, s); steps++;
      }
    } else if (pending.stage === 'blockRespond') {
      let acted = false;
      for (const p of shuffledPlayers()) {
        if (s.pending?.stage !== 'blockRespond') break;
        if (p.eliminated || p.id === pending.blockerId || pending.passed.includes(p.id)) continue;
        if (p.id === scriptedId) { step(respondBlock(s, p, 'pass', rng)); acted = true; continue; }
        step(respondBlock(s, p, botChallengeBlock(s, p, mem, rng), rng));
        acted = true;
      }
      if (!acted) { rejected++; break; }
    } else if (pending.stage === 'chooseLose') {
      const p = byId(s, pending.playerId);
      step(chooseLose(s, p, p.id === scriptedId ? p.hand[0].id : botChooseLose(s, p, mem), rng));
    } else if (pending.stage === 'exchange') {
      const p = byId(s, pending.actorId);
      const keep = p.id === scriptedId ? p.hand.slice(0, pending.keepCount).map(c => c.id) : botChooseExchange(s, p, mem, rng);
      step(chooseExchange(s, p, keep, rng));
    }
  }
  return { steps, rejected, winner: s.winner, phase: s.phase };
}

t('certain bluff is always challenged (copiesLeft == 0)', () => {
  const s = mk(4, 3);
  const bot = give(s, 'p1', ['duke', 'captain']);
  give(s, 'p2', ['assassin']); byId(s, 'p2').revealed = [{ id: 'duke-r0', kind: 'duke' }];
  give(s, 'p3', ['contessa']); byId(s, 'p3').revealed = [{ id: 'duke-r1', kind: 'duke' }];
  give(s, 'p0', ['assassin', 'captain']);
  setTurn(s, 'p0');
  const mem = createBotMemory(); updateBotMemory(mem, s);
  assert.equal(declareAction(s, byId(s, 'p0'), 'tax', undefined, rng0), true);
  updateBotMemory(mem, s);
  assert.equal(copiesLeft(s, bot, 'duke'), 0);
  for (let seed = 1; seed <= 50; seed++) {
    assert.equal(botRespond(s, bot, mem, mkRng(seed)), 'challenge', `seed ${seed}`);
  }
});

t('certain bluff block is always challenged (copiesLeft == 0)', () => {
  const s = mk(4, 3);
  const bot = give(s, 'p0', ['contessa', 'contessa']);
  give(s, 'p1', ['captain', 'assassin']);
  give(s, 'p2', ['duke']); byId(s, 'p2').revealed = [{ id: 'contessa-r0', kind: 'contessa' }];
  give(s, 'p3', ['captain', 'ambassador']);
  setCoins(s, 'p0', 5);
  setTurn(s, 'p0');
  const mem = createBotMemory(); updateBotMemory(mem, s);
  assert.equal(declareAction(s, bot, 'assassinate', 'p1', rng0), true);
  updateBotMemory(mem, s);
  assert.equal(respond(s, byId(s, 'p1'), 'block', 'contessa', rng0), true);
  updateBotMemory(mem, s);
  assert.equal(copiesLeft(s, bot, 'contessa'), 0);
  for (let seed = 1; seed <= 30; seed++) {
    assert.equal(botChallengeBlock(s, bot, mem, mkRng(seed)), 'challenge', `seed ${seed}`);
  }
});

t('bots never bluff a character with copiesLeft == 0 (1000 seeded games)', () => {
  let violations = 0, bluffClaims = 0, trueClaims = 0;
  for (let g = 0; g < 1000; g++) {
    const s = mk(4, 1000 + g);
    const mem = createBotMemory(); updateBotMemory(mem, s);
    simulate(s, {
      rng: mkRng(5000 + g), mem,
      onBotClaim: (st, bot, char) => {
        if (bot.hand.some(c => c.kind === char)) { trueClaims++; return; }
        bluffClaims++;
        if (copiesLeftIndependent(st, bot, char) <= 0) violations++;
      },
    });
  }
  assert.equal(violations, 0, 'no certain-bluff claims');
  assert.ok(bluffClaims > 100, `bots do bluff sometimes (saw ${bluffClaims})`);
  assert.ok(trueClaims > 100, `bots claim truly sometimes (saw ${trueClaims})`);
});

t('no information leak: permuting hidden hands + court order changes nothing', () => {
  const build = () => {
    const s = mk(4, 11);
    give(s, 'p0', ['duke', 'assassin']);
    give(s, 'p1', ['captain', 'contessa']);
    give(s, 'p2', ['ambassador', 'duke']);
    give(s, 'p3', ['assassin', 'captain']);
    setCoins(s, 'p0', 4); setCoins(s, 'p1', 3); setCoins(s, 'p2', 2); setCoins(s, 'p3', 5);
    return s;
  };
  const permute = (s) => {
    const c = JSON.parse(JSON.stringify(s));
    const h2 = c.players[2].hand, h3 = c.players[3].hand;
    c.players[2].hand = h3; c.players[3].hand = h2;
    c.court.reverse();
    c.stats = { p0: { actions: 9, challengeWins: 9, bluffs: 9 } };
    c._pendingBluff = !c._pendingBluff;
    return c;
  };
  // Respond decision.
  {
    const a = build(); setTurn(a, 'p0');
    declareAction(a, byId(a, 'p0'), 'tax', undefined, rng0);
    const b = permute(a);
    const memA = createBotMemory(); updateBotMemory(memA, a);
    const memB = createBotMemory(); updateBotMemory(memB, b);
    for (let seed = 1; seed <= 20; seed++) {
      assert.equal(botRespond(a, byId(a, 'p1'), memA, mkRng(seed)), botRespond(b, byId(b, 'p1'), memB, mkRng(seed)), `respond seed ${seed}`);
      assert.equal(botBlock(a, byId(a, 'p1'), memA, mkRng(seed)), botBlock(b, byId(b, 'p1'), memB, mkRng(seed)), `block seed ${seed}`);
    }
  }
  // Declare decision.
  {
    const a = build(); setTurn(a, 'p1');
    const b = permute(a);
    const memA = createBotMemory(); updateBotMemory(memA, a);
    const memB = createBotMemory(); updateBotMemory(memB, b);
    for (let seed = 1; seed <= 20; seed++) {
      assert.deepEqual(botDeclare(a, byId(a, 'p1'), memA, mkRng(seed)), botDeclare(b, byId(b, 'p1'), memB, mkRng(seed)), `declare seed ${seed}`);
    }
  }
  // Exchange decision.
  {
    const a = build();
    const botA = byId(a, 'p1');
    botA.hand = [
      { id: 'captain-t0', kind: 'captain' }, { id: 'contessa-t1', kind: 'contessa' },
      { id: 'duke-d0', kind: 'duke' }, { id: 'assassin-d1', kind: 'assassin' },
    ];
    a.pending = { stage: 'exchange', actorId: 'p1', keepCount: 2, drawnCount: 2 };
    const b = permute(a);
    const memA = createBotMemory(); updateBotMemory(memA, a);
    const memB = createBotMemory(); updateBotMemory(memB, b);
    for (let seed = 1; seed <= 20; seed++) {
      assert.deepEqual(
        [...botChooseExchange(a, byId(a, 'p1'), memA, mkRng(seed))].sort(),
        [...botChooseExchange(b, byId(b, 'p1'), memB, mkRng(seed))].sort(),
        `exchange seed ${seed}`,
      );
    }
  }
});

t('200 full games at 2-6 seats finish with a winner and zero rejected bot moves', () => {
  let scriptedGames = 0, scriptedWins = 0;
  for (const count of [2, 3, 4, 5, 6]) {
    for (let g = 0; g < 40; g++) {
      const seed = count * 1000 + g;
      const s = mk(count, seed);
      const mem = createBotMemory(); updateBotMemory(mem, s);
      const scripted = g % 2 === 1;
      const r = simulate(s, { rng: mkRng(seed * 7 + 1), mem, scriptedId: scripted ? 'p0' : null });
      assert.equal(r.phase, 'results', `${count}p game ${g} finished (steps=${r.steps})`);
      assert.ok(r.winner, `${count}p game ${g} has a winner`);
      assert.equal(r.rejected, 0, `${count}p game ${g} rejected bot moves`);
      assert.ok(r.steps < 600, `${count}p game ${g} under step cap (${r.steps})`);
      if (scripted) { scriptedGames++; if (r.winner === 'p0') scriptedWins++; }
    }
  }
  assert.ok(scriptedWins / scriptedGames < 0.6, `income-only scripted seat rarely wins (${scriptedWins}/${scriptedGames})`);
});

t('choose-lose keeps the valuable card in context', () => {
  // Rich late bot keeps Assassin over Ambassador.
  {
    const s = mk(4, 5);
    const bot = give(s, 'p1', ['assassin', 'ambassador']);
    setCoins(s, 'p1', 5);
    byId(s, 'p3').eliminated = true; byId(s, 'p3').hand = [];
    const mem = createBotMemory(); updateBotMemory(mem, s);
    assert.equal(botChooseLose(s, bot, mem), 'ambassador-t1');
  }
  // Opponent just claimed Assassin: keep Contessa.
  {
    const s = mk(4, 5);
    const bot = give(s, 'p1', ['contessa', 'captain']);
    give(s, 'p0', ['assassin', 'duke']); setCoins(s, 'p0', 4);
    setTurn(s, 'p0');
    const mem = createBotMemory(); updateBotMemory(mem, s);
    assert.equal(declareAction(s, byId(s, 'p0'), 'assassinate', 'p2', rng0), true);
    updateBotMemory(mem, s);
    assert.equal(botChooseLose(s, bot, mem), 'captain-t1');
  }
  // 1v1 vs a 7+ coin opponent: Contessa cannot stop a Coup — keep Assassin.
  {
    const s = mk(2, 5);
    const bot = give(s, 'p1', ['contessa', 'assassin']);
    setCoins(s, 'p1', 3); setCoins(s, 'p0', 8);
    const mem = createBotMemory(); updateBotMemory(mem, s);
    assert.equal(botChooseLose(s, bot, mem), 'contessa-t0');
  }
});

t('exchange keeps Duke + Assassin when drawn', () => {
  const s = mk(4, 5);
  const bot = byId(s, 'p1');
  bot.hand = [
    { id: 'captain-t0', kind: 'captain' }, { id: 'contessa-t1', kind: 'contessa' },
    { id: 'duke-d0', kind: 'duke' }, { id: 'assassin-d1', kind: 'assassin' },
  ];
  s.pending = { stage: 'exchange', actorId: 'p1', keepCount: 2, drawnCount: 2 };
  const mem = createBotMemory(); updateBotMemory(mem, s);
  for (let seed = 1; seed <= 20; seed++) {
    assert.deepEqual([...botChooseExchange(s, bot, mem, mkRng(seed))].sort(), ['assassin-d1', 'duke-d0'], `seed ${seed}`);
  }
});

t('1-influence bot without Contessa bluff-blocks an assassination at high rate', () => {
  const s = mk(4, 5);
  const bot = give(s, 'p1', ['captain']);
  give(s, 'p0', ['assassin', 'duke']); setCoins(s, 'p0', 5);
  setTurn(s, 'p0');
  const mem = createBotMemory(); updateBotMemory(mem, s);
  assert.equal(declareAction(s, byId(s, 'p0'), 'assassinate', 'p1', rng0), true);
  updateBotMemory(mem, s);
  let blocks = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rng = mkRng(seed);
    if (botRespond(s, bot, mem, rng) === 'challenge') continue;
    if (botBlock(s, bot, mem, rng) === 'contessa') blocks++;
  }
  assert.ok(blocks / 200 > 0.7, `bluff-block rate ${blocks}/200`);
  // But never when every Contessa is accounted for.
  byId(s, 'p2').revealed = [{ id: 'contessa-r0', kind: 'contessa' }, { id: 'contessa-r1', kind: 'contessa' }];
  byId(s, 'p3').revealed = [{ id: 'contessa-r2', kind: 'contessa' }];
  assert.equal(copiesLeft(s, bot, 'contessa'), 0);
  for (let seed = 1; seed <= 30; seed++) assert.equal(botBlock(s, bot, mem, mkRng(seed)), null, `seed ${seed}`);
});

t('proven-then-swapped: re-claiming a just-proved Duke draws far more challenges', () => {
  const setup = () => {
    const s = mk(4, 9);
    give(s, 'p0', ['duke', 'captain']);
    give(s, 'p1', ['captain', 'ambassador']);
    give(s, 'p2', ['assassin', 'contessa']);
    give(s, 'p3', ['ambassador', 'contessa']);
    s.court = [
      { id: 'captain-c0', kind: 'captain' }, { id: 'ambassador-c0', kind: 'ambassador' },
      { id: 'contessa-c0', kind: 'contessa' },
    ];
    setTurn(s, 'p0');
    const mem = createBotMemory(); updateBotMemory(mem, s);
    return { s, mem };
  };
  // First Duke claim.
  let firstRate;
  {
    const { s, mem } = setup();
    assert.equal(declareAction(s, byId(s, 'p0'), 'tax', undefined, rng0), true);
    updateBotMemory(mem, s);
    let challenges = 0;
    for (let seed = 1; seed <= 200; seed++) if (botRespond(s, byId(s, 'p1'), mem, mkRng(seed)) === 'challenge') challenges++;
    firstRate = challenges / 200;
  }
  // p0 proves Duke (card swaps away), then claims Duke again next turn.
  let secondRate;
  {
    const { s, mem } = setup();
    assert.equal(declareAction(s, byId(s, 'p0'), 'tax', undefined, rng0), true);
    updateBotMemory(mem, s);
    assert.equal(respond(s, byId(s, 'p2'), 'challenge', undefined, rng0), true);
    updateBotMemory(mem, s);
    assert.equal(s.pending.stage, 'chooseLose');
    assert.equal(chooseLose(s, byId(s, 'p2'), byId(s, 'p2').hand[0].id, rng0), true);
    updateBotMemory(mem, s);
    assert.ok(!byId(s, 'p0').hand.some(c => c.kind === 'duke'), 'proven Duke was swapped away');
    assert.ok(mem.players.p0.provenThenSwapped.duke != null, 'ledger recorded the swap');
    setTurn(s, 'p0');
    assert.equal(declareAction(s, byId(s, 'p0'), 'tax', undefined, rng0), true);
    updateBotMemory(mem, s);
    assert.ok(suspicionScore(mem, s, byId(s, 'p1'), 'p0', 'duke', true) > 3, 'suspicion jumped after the swap');
    let challenges = 0;
    for (let seed = 1; seed <= 200; seed++) if (botRespond(s, byId(s, 'p1'), mem, mkRng(seed)) === 'challenge') challenges++;
    secondRate = challenges / 200;
  }
  assert.ok(secondRate > firstRate + 0.4, `first=${firstRate} second=${secondRate}`);
});

t('ledger: an Exchange clears claim inferences for that player', () => {
  const s = mk(4, 5);
  const mem = createBotMemory(); updateBotMemory(mem, s);
  s.feed = [{ kind: 'action', by: 'p0', action: 'tax', char: 'duke' }];
  updateBotMemory(mem, s);
  assert.equal(mem.players.p0.claims.duke, 1);
  s.feed = [{ kind: 'exchange', by: 'p0' }, ...s.feed];
  updateBotMemory(mem, s);
  assert.equal(mem.players.p0.claims.duke, 0);
  assert.deepEqual(mem.players.p0.provenThenSwapped, {});
});

t('ledger: host migration rebuilds the whole round from the retained feed', () => {
  const s = mk(6, 42);
  const mem = createBotMemory(); updateBotMemory(mem, s);
  simulate(s, { rng: mkRng(7), mem, maxSteps: 40 });
  assert.ok(s.feed.length > 8, `state feed retains history (len=${s.feed.length})`);
  assert.equal(publicState(s).feed.length, 8, 'public view still ships 8 entries');
  // A successor host starts with an empty memory and rebuilds.
  const rebuilt = createBotMemory(); updateBotMemory(rebuilt, s);
  assert.equal(rebuilt.claimsTotal, mem.claimsTotal, 'claims total rebuilt');
  assert.deepEqual(rebuilt.players, mem.players, 'per-player ledger rebuilt identically');
});

t('botDeclare always returns a legal action with a legal target', () => {
  for (const count of [2, 4, 6]) {
    for (let g = 0; g < 30; g++) {
      const s = mk(count, count * 100 + g);
      const mem = createBotMemory(); updateBotMemory(mem, s);
      const actor = byId(s, s.turn);
      const d = botDeclare(s, actor, mem, mkRng(g + 1));
      assert.equal(declareAction(s, actor, d.kind, d.targetId, rng0), true, `${count}p ${g}: ${d.kind}`);
    }
  }
});

console.log(`\n${n} tests, ${process.exitCode ? 'FAILURES' : 'ALL PASS'}`);
