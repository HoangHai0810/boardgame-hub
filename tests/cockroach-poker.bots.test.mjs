// Cockroach Poker bot tests.
// Run: ./client/node_modules/.bin/esbuild games/cockroach-poker/logic.ts --bundle --format=esm --outfile=games/cockroach-poker/logic.mjs
//      ./client/node_modules/.bin/esbuild games/cockroach-poker/bots.ts --bundle --format=esm --outfile=games/cockroach-poker/bots.mjs
//      node tests/cockroach-poker.bots.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, offer, judge, peek, passOn,
  unseenPlayers, displayCount,
  CREATURES,
} from '../games/cockroach-poker/logic.mjs';
import {
  botOffer, botDecide, botPassOn, botClaimProbability,
} from '../games/cockroach-poker/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
let seed = 777;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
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

// ---- offer ----
t('botOffer: a card from its own hand, a real opponent, a valid claim', () => {
  for (let g = 0; g < 50; g++) {
    const s = start(mk(2 + Math.floor(rngSeed() * 5)), rngSeed);
    const bot = s.players[0];
    const o = botOffer(s, bot, rngSeed);
    assert.ok(o, 'an offer exists');
    assert.ok(bot.hand.some(c => c.id === o.cardId), 'card is in the bot hand');
    assert.ok(s.players.some(p => p.id === o.targetId && p.id !== bot.id), 'target is another player');
    assert.ok(CREATURES.includes(o.claim), 'claim is a creature');
  }
});
t('botOffer targets the opponent displaying the most of the offered kind', () => {
  const s = start(mk(4));
  const bot = s.players[0];
  setHand(s, 'p0', ['cockroach', 'bat', 'fly']);
  setDisplay(s, 'p2', ['cockroach', 'cockroach', 'cockroach']);
  const o = botOffer(s, bot, rng0);
  assert.ok(o, 'an offer exists');
  assert.equal(o.targetId, 'p2', 'targets the player showing 3 cockroaches');
  assert.equal(bot.hand.find(c => c.id === o.cardId).kind, 'cockroach');
});

// ---- anti-loop: never pass straight back to the last round partner ----
// Regression: one real solo game had 25 of 26 rounds between the
// same two bots (An↔Chi) while the other two never received a card.
// The taker of a round opens the next one, so danger-max kept
// picking the same partner both ways.
t('botOffer never passes back to the last round partner when others exist (bot was giver)', () => {
  const s = start(mk(4));
  const bot = s.players[0];
  setHand(s, 'p0', ['cockroach', 'bat', 'fly']);
  // p1 is the most dangerous target for a bat WITHOUT the fix
  // (3 bats on display) — the fix must still not pick them.
  setDisplay(s, 'p1', ['cockroach', 'cockroach', 'cockroach', 'bat', 'bat', 'bat']);
  s.turnId = 'p0';
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], true), 'judge guesses true, correct');
  assert.equal(s.turnId, 'p0', 'giver takes the card and offers next');
  const o = botOffer(s, bot, rng0);
  assert.ok(o, 'an offer exists');
  assert.notEqual(o.targetId, 'p1', 'does not pass straight back to the judge');
  assert.ok(['p2', 'p3'].includes(o.targetId), 'targets someone else');
});
t('botOffer never passes back to the last round partner when others exist (bot was judge)', () => {
  const s = start(mk(4));
  setHand(s, 'p0', ['cockroach']);
  setHand(s, 'p1', ['bat', 'fly', 'toad']);
  setDisplay(s, 'p0', ['bat', 'bat', 'bat']);
  s.turnId = 'p0';
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], false), 'judge guesses false, wrong');
  assert.equal(s.turnId, 'p1', 'judge takes the card and offers next');
  const o = botOffer(s, s.players[1], rng0);
  assert.ok(o, 'an offer exists');
  assert.notEqual(o.targetId, 'p0', 'does not pass straight back to the giver');
  assert.ok(['p2', 'p3'].includes(o.targetId), 'targets someone else');
});
t('botOffer in a 2-player game still offers to the only opponent', () => {
  const s = start(mk(2));
  setHand(s, 'p0', ['cockroach', 'bat']);
  setDisplay(s, 'p1', ['cockroach', 'cockroach', 'cockroach']);
  s.turnId = 'p0';
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  assert.ok(judge(s, s.players[1], true), 'judge guesses true, correct');
  assert.equal(s.turnId, 'p0', 'giver takes the card and offers next');
  const o = botOffer(s, s.players[0], rng0);
  assert.ok(o, 'an offer exists');
  assert.equal(o.targetId, 'p1', 'the only legal target stays available');
});

// ---- decide ----
t('botDecide: 3 of the claimed kind on display -> judge "true" (safe)', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['cockroach', 'bat']);
  setDisplay(s, 'p1', ['cockroach', 'cockroach', 'cockroach']);
  doOffer(s, 'cockroach', 'p1', 'cockroach');
  const d = botDecide(s, s.players[1], rng0);
  assert.deepEqual(d, { kind: 'judge', guess: true });
});
t('botDecide: claim provably false (all 8 copies visible) -> judge "false"', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['bat', 'fly']);
  setDisplay(s, 'p0', ['cockroach', 'cockroach', 'cockroach']);
  setDisplay(s, 'p2', ['cockroach', 'cockroach']);
  setHand(s, 'p1', ['cockroach', 'cockroach', 'cockroach', 'bat']);
  doOffer(s, 'bat', 'p1', 'cockroach');
  assert.equal(botClaimProbability(s, s.players[1]), 0, 'no cockroach left unaccounted for');
  const d = botDecide(s, s.players[1], rng0);
  assert.deepEqual(d, { kind: 'judge', guess: false });
});
t('botDecide: claim almost certainly true -> judge "true"', () => {
  const s = start(mk(2));
  s.turnId = 'p0';
  setHand(s, 'p0', ['bat']);
  setHand(s, 'p1', ['fly']);
  doOffer(s, 'bat', 'p1', 'cockroach');
  assert.ok(botClaimProbability(s, s.players[1]) > 0.65);
  const d = botDecide(s, s.players[1], rng0);
  assert.deepEqual(d, { kind: 'judge', guess: true });
});
t('botDecide: uncertain claim with someone unseen -> peek', () => {
  const s = start(mk(4));
  s.turnId = 'p0';
  setHand(s, 'p0', ['bat', 'fly']);
  setHand(s, 'p1', ['cockroach', 'bat']);
  setHand(s, 'p2', ['fly', 'toad']);
  setHand(s, 'p3', ['rat', 'spider']);
  setDisplay(s, 'p0', ['cockroach', 'cockroach']);
  doOffer(s, 'bat', 'p1', 'cockroach');
  const p = botClaimProbability(s, s.players[1]);
  assert.ok(p >= 0.35 && p <= 0.65, `P in the uncertain band, got ${p}`);
  assert.ok(unseenPlayers(s).length > 0);
  assert.deepEqual(botDecide(s, s.players[1], rng0), { kind: 'peek' });
});
t('botDecide: uncertain claim but nobody unseen -> judge', () => {
  const s = start(mk(2));
  s.turnId = 'p0';
  setHand(s, 'p0', ['bat', 'fly']);
  setHand(s, 'p1', ['cockroach', 'bat']);
  setDisplay(s, 'p0', ['cockroach', 'cockroach', 'cockroach', 'cockroach', 'cockroach']);
  doOffer(s, 'bat', 'p1', 'cockroach');
  const p = botClaimProbability(s, s.players[1]);
  assert.ok(p >= 0.35 && p <= 0.65, `P in the uncertain band, got ${p}`);
  assert.equal(unseenPlayers(s).length, 0, '2-player game: nobody unseen');
  const d = botDecide(s, s.players[1], rng0);
  assert.equal(d.kind, 'judge');
});

// ---- pass on ----
t('botPassOn: never targets a seen player; target is unseen, claim valid', () => {
  for (let g = 0; g < 50; g++) {
    const s = start(mk(4), rngSeed);
    s.turnId = 'p0';
    setHand(s, 'p0', ['cockroach', 'bat']);
    doOffer(s, 'cockroach', 'p1', 'cockroach');
    const b1 = s.players.find(x => x.id === 'p1');
    assert.ok(peek(s, b1), 'p1 peeks');
    const po = botPassOn(s, b1, 'cockroach', rngSeed);
    assert.ok(po, 'a pass-on exists');
    assert.ok(unseenPlayers(s).some(p => p.id === po.targetId), 'target is unseen');
    assert.ok(CREATURES.includes(po.claim), 'claim is a creature');
  }
});

// ---- honesty: bots read only public info + their own hand ----
t('bot decisions are invariant to hidden hands + set-aside (permutation)', () => {
  // One fixed 4-player scene; record the bots' decisions, then permute
  // only hidden cards (other players' hands) and confirm identical
  // decisions. A bot that read a hidden hand would change its mind.
  const scene = () => {
    const s = start(mk(4), rngSeed);
    setHand(s, 'p0', ['cockroach', 'bat', 'fly', 'toad']);
    setHand(s, 'p1', ['rat', 'scorpion', 'spider', 'stinkbug']);
    setHand(s, 'p2', ['cockroach', 'cockroach', 'bat', 'bat']);
    setHand(s, 'p3', ['fly', 'fly', 'toad', 'toad']);
    s.turnId = 'p0';
    doOffer(s, 'cockroach', 'p1', 'fly');
    return s;
  };
  const decideAll = (s) => {
    const d1 = botDecide(s, s.players[1], rng0);
    const o1 = botOffer(s, s.players[0], rng0);
    assert.ok(peek(s, s.players[1]), 'p1 peeks for the pass-on probe');
    const po1 = botPassOn(s, s.players[1], 'cockroach', rng0);
    return [d1, o1, po1];
  };
  const sA = scene();
  const a = decideAll(sA);
  const sB = scene();
  // Permute the hidden hands: p2 and p3 swap kinds wholesale.
  const h2 = sB.players[2].hand, h3 = sB.players[3].hand;
  sB.players[2].hand = h3.map((c, i) => ({ id: `p2-x-${i}`, kind: c.kind }));
  sB.players[3].hand = h2.map((c, i) => ({ id: `p3-x-${i}`, kind: c.kind }));
  const b = decideAll(sB);
  assert.deepEqual(b, a, 'decisions ignore hidden hands');
  // Set-aside cards are hidden too: permuting them must not matter.
  const sC = start(mk(2), rngSeed);
  setHand(sC, 'p0', ['bat', 'fly']);
  setHand(sC, 'p1', ['rat', 'spider']);
  sC.turnId = 'p0';
  doOffer(sC, 'bat', 'p1', 'cockroach');
  const dC1 = botDecide(sC, sC.players[1], rng0);
  sC.setAside = sC.setAside.map((c, i) => ({ id: `sa-x-${i}`, kind: CREATURES[i % CREATURES.length] }));
  const dC2 = botDecide(sC, sC.players[1], rng0);
  assert.deepEqual(dC2, dC1, 'decisions ignore set-aside cards');
});

// ---- tie-breaking: no systematic exclusion of any opponent ----
// Regression: a sequential "replace with p=0.3" tie-break biased
// botOffer/botPassOn toward the last player in the list, so bots
// almost never targeted the human host (first in the list) and the
// human never received a card in two full browser games.
t('botOffer tie-break reaches every opponent, incl. the first player', () => {
  const seen = new Set();
  for (let g = 0; g < 200; g++) {
    const s = start(mk(6), rngSeed);
    const bot = s.players[5];
    setHand(s, 'p5', ['cockroach', 'bat', 'fly', 'toad', 'rat']);
    const o = botOffer(s, bot, rngSeed);
    assert.ok(o, 'an offer exists');
    seen.add(o.targetId);
  }
  for (const p of ['p0', 'p1', 'p2', 'p3', 'p4']) assert.ok(seen.has(p), `p0..p4 all targeted, missing one of ${[...seen]}`);
});
t('botPassOn tie-break reaches every unseen player, incl. the first', () => {
  const seen = new Set();
  for (let g = 0; g < 200; g++) {
    const s = start(mk(6), rngSeed);
    setHand(s, 'p0', ['cockroach', 'bat', 'fly']);
    s.turnId = 'p0';
    doOffer(s, 'cockroach', 'p1', 'cockroach');
    const b1 = s.players.find(x => x.id === 'p1');
    assert.ok(peek(s, b1), 'p1 peeks');
    const po = botPassOn(s, b1, 'cockroach', rngSeed);
    assert.ok(po, 'a pass-on exists');
    seen.add(po.targetId);
  }
  // p0 gave the card and p1 peeked at it, so neither can be a pass
  // target — the unseen set is p2..p5 and all of them must be reached.
  for (const p of ['p2', 'p3', 'p4', 'p5']) assert.ok(seen.has(p), `all unseen targeted, missing one of ${[...seen]}`);
});

// ---- full bot-only games ----
t('200 bot-only games terminate with zero rejected bot moves', () => {
  let rejected = 0;
  for (let g = 0; g < 200; g++) {
    const s = start(mk(2 + Math.floor(rngSeed() * 5)), rngSeed);
    for (const p of s.players) p.isBot = true;
    let guard = 0;
    while (s.phase === 'playing' && guard++ < 1000) {
      const p = s.players.find(x => x.id === s.turnId);
      if (!p) { rejected += 1; break; }
      if (s.stage === 'offer') {
        const o = botOffer(s, p, rngSeed);
        if (!o || !offer(s, p, o.cardId, o.targetId, o.claim)) rejected += 1;
      } else if (s.stage === 'decide') {
        const d = botDecide(s, p, rngSeed);
        if (d.kind === 'judge') { if (!judge(s, p, d.guess)) rejected += 1; }
        else if (!peek(s, p)) rejected += 1;
      } else if (s.stage === 'pass') {
        const po = botPassOn(s, p, s.current.card.kind, rngSeed);
        if (!po || !passOn(s, p, po.targetId, po.claim)) rejected += 1;
      }
      if (rejected) break;
    }
    assert.equal(s.phase, 'results', `game ${g} terminates (guard=${guard})`);
    assert.ok(s.loserId);
  }
  assert.equal(rejected, 0, 'no rejected bot moves in 200 games');
});

// ---- spread: no more An↔Chi loop, nobody stands and watches ----
// Same 200-game simulation, tracking who the cards actually reach:
// before the fix, 127/200 games had a same-pair run ≥ 10 rounds and
// 134/200 had a player who never received a card at all.
t('200 bot-only games: no same-pair run, every player receives a card', () => {
  let maxRun = 0;
  let neverReceived = 0;
  for (let g = 0; g < 200; g++) {
    const s = start(mk(2 + Math.floor(rngSeed() * 5)), rngSeed);
    for (const p of s.players) p.isBot = true;
    const received = new Set();
    let prevPair = null, run = 0, seenRounds = 0, guard = 0, rejected = 0;
    while (s.phase === 'playing' && guard++ < 1000) {
      const p = s.players.find(x => x.id === s.turnId);
      if (!p) { rejected += 1; break; }
      if (s.stage === 'offer') {
        const o = botOffer(s, p, rngSeed);
        if (!o || !offer(s, p, o.cardId, o.targetId, o.claim)) { rejected += 1; break; }
        received.add(o.targetId);
      } else if (s.stage === 'decide') {
        const d = botDecide(s, p, rngSeed);
        if (d.kind === 'judge') { if (!judge(s, p, d.guess)) { rejected += 1; break; } }
        else if (!peek(s, p)) { rejected += 1; break; }
      } else if (s.stage === 'pass') {
        const po = botPassOn(s, p, s.current.card.kind, rngSeed);
        if (!po || !passOn(s, p, po.targetId, po.claim)) { rejected += 1; break; }
        received.add(po.targetId);
      }
      if (s.rounds.length > seenRounds) {
        seenRounds = s.rounds.length;
        // A 2-player game has only one possible pair, so a "run"
        // there is the whole game by design — only 3+ player games
        // can (and must) break the pair.
        if (s.players.length >= 3) {
          const r = s.rounds[s.rounds.length - 1];
          const pair = [r.giverId, r.judgeId].sort().join('|');
          run = pair === prevPair ? run + 1 : 1;
          prevPair = pair;
          if (run > maxRun) maxRun = run;
        }
      }
    }
    assert.equal(rejected, 0, `game ${g}: no rejected bot moves`);
    assert.equal(s.phase, 'results', `game ${g} terminates`);
    if (s.players.some(p => !received.has(p.id))) neverReceived += 1;
  }
  assert.ok(maxRun <= 1, `no two consecutive rounds share a pair, max run ${maxRun}`);
  assert.equal(neverReceived, 0, 'every player receives a card in every game');
});

console.log(`\n${n} tests, ${process.exitCode ? 'FAILURES' : 'all passed'}`);
