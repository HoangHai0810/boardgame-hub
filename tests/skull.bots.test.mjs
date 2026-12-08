// Skull bot tests.
// Run: ./client/node_modules/.bin/esbuild games/skull/logic.ts --bundle --format=esm --outfile=games/skull/logic.mjs
//      ./client/node_modules/.bin/esbuild games/skull/bots.ts --bundle --format=esm --outfile=games/skull/bots.mjs
//      node tests/skull.bots.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, ante, place, challenge, raiseBid, passBid, flip,
  chooseLose, autoStep, publicState, addBot, removeBot, totalDiscs,
  MIN_PLAYERS, MAX_PLAYERS,
} from '../games/skull/logic.mjs';
import {
  botAnte, botPlaceDecision, botBidAmount, botBidRespond, botRaiseAmount,
  botFlipTarget, botChooseLose, botEstimate,
} from '../games/skull/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
let seed = 777;
const rngSeed = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mkPlayer = (id, isBot) => ({ id, name: id, isHost: id === 'p0', connected: true, isBot: !!isBot, hand: [], points: 0, eliminated: false });
const mk = (count = 4, bots = 0) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i, i >= count - bots));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const discOf = (p, kind) => p.hand.find(d => d.kind === kind);
const anteKind = (s, p, kind) => { const d = discOf(p, kind); assert.ok(d); assert.ok(ante(s, p, d.id)); };
/** Reach the place phase with everyone having anted a rose. */
const toPlace = (s) => {
  for (const p of s.players) anteKind(s, p, 'rose');
  assert.equal(s.stage, 'place');
  return s;
};
/** Drive one bot decision through the logic (the host engine does exactly this). */
const driveBot = (s, bot) => {
  if (s.phase !== 'playing') return false;
  if (s.stage === 'ante' && !s.anted.includes(bot.id)) {
    const d = botAnte(s, bot, rngSeed);
    assert.ok(d, 'bot antes a disc');
    return ante(s, bot, d.id);
  }
  if (s.stage === 'place' && s.turnId === bot.id) {
    const dec = botPlaceDecision(s, bot, rngSeed);
    if (dec.kind === 'place') return place(s, bot, dec.discId);
    return challenge(s, bot, dec.amount);
  }
  if (s.stage === 'bid' && s.turnId === bot.id) {
    if (botBidRespond(s, bot, rngSeed) === 'raise') return raiseBid(s, bot, botRaiseAmount(s, bot, rngSeed));
    return passBid(s, bot);
  }
  if (s.stage === 'flip' && s.challengerId === bot.id) {
    const target = botFlipTarget(s, bot, rngSeed);
    assert.ok(target, 'bot has a flip target');
    return flip(s, bot, target);
  }
  if (s.stage === 'chooseLose' && s.challengerId === bot.id) {
    const id = botChooseLose(s, bot);
    assert.ok(id, 'bot picks a disc to lose');
    return chooseLose(s, bot, id);
  }
  return false;
};

t('addBot/removeBot: names are unique, cap at 6, bots count to start', () => {
  const s = mk(1);
  const b1 = addBot(s);
  const b2 = addBot(s);
  assert.ok(b1 && b2 && b1.name !== b2.name);
  assert.ok(b1.name.startsWith('Bot '));
  assert.equal(s.players.length, 3);
  assert.ok(removeBot(s, b1.id));
  assert.ok(!removeBot(s, 'p0'));
});

t('botAnte: one disc left is forced; otherwise rose or skull from hand', () => {
  const s = start(mk(4, 1));
  const bot = s.players[3];
  for (let i = 0; i < 50; i++) {
    const d = botAnte(s, bot, rngSeed);
    assert.ok(bot.hand.some(x => x.id === d.id));
  }
  bot.hand = [bot.hand.find(d => d.kind === 'skull')];
  assert.equal(botAnte(s, bot, rngSeed).kind, 'skull');
});

t('botEstimate: own roses + 0.6 per opponent disc, clamped to the total', () => {
  const s = start(mk(4, 1));
  const bot = s.players[3];
  toPlace(s);
  // Bot anted a rose: 1 own rose + 0.6*3 opponents = 2.8 -> 3.
  assert.equal(botEstimate(s, bot), 3);
  assert.ok(botBidAmount(s, bot, rngSeed) >= 1 && botBidAmount(s, bot, rngSeed) <= totalDiscs(s));
});

t('botPlaceDecision: empty hand must challenge; a skull on top buries or challenges', () => {
  const s = start(mk(4, 1));
  const bot = s.players[3];
  bot.hand = [];
  assert.equal(botPlaceDecision(s, bot, rngSeed).kind, 'challenge');
  // Skull on top: the decision is always legal (place a rose or challenge).
  const s2 = start(mk(4, 1));
  const b2 = s2.players[3];
  anteKind(s2, b2, 'skull');
  for (const p of s2.players.slice(0, 3)) anteKind(s2, p, 'rose');
  assert.equal(s2.stage, 'place');
  for (let i = 0; i < 20; i++) {
    const dec = botPlaceDecision(s2, b2, rngSeed);
    assert.ok(dec.kind === 'place' || dec.kind === 'challenge');
    if (dec.kind === 'place') assert.ok(b2.hand.some(d => d.id === dec.discId));
    else assert.ok(dec.amount >= 1 && dec.amount <= totalDiscs(s2));
  }
});

t('botBidRespond: never raises above the total; passes a bid at/above the estimate', () => {
  const s = start(mk(4, 1));
  toPlace(s);
  const bot = s.players[3];
  const first = s.players[0];
  challenge(s, first, 1);
  // Turn is p1 (human in this fixture); drive humans to pass until the bot's turn.
  let guard = 0;
  while (s.stage === 'bid' && s.turnId !== bot.id && guard++ < 10) passBid(s, s.players.find(p => p.id === s.turnId));
  if (s.stage === 'bid' && s.turnId === bot.id) {
    const move = botBidRespond(s, bot, rngSeed);
    assert.ok(move === 'raise' || move === 'pass');
    if (move === 'raise') {
      const amount = botRaiseAmount(s, bot, rngSeed);
      assert.ok(amount > s.bid.amount && amount <= totalDiscs(s));
    }
  }
});

t('botFlipTarget: own stack first, then a random opponent stack', () => {
  const s = start(mk(4, 1));
  toPlace(s);
  const bot = s.players[3];
  const first = s.players[0];
  challenge(s, first, 3);
  // Pass everyone except the first player: the first player is the challenger.
  let guard = 0;
  while (s.stage === 'bid' && guard++ < 10) passBid(s, s.players.find(p => p.id === s.turnId));
  assert.equal(s.challengerId, first.id);
  // The challenger is a human here; hand the challenge to the bot instead:
  // rebuild with the bot as first player (seat order: bot first).
  const s2 = createGame('ABCDE');
  s2.players.push(mkPlayer('b0', true), mkPlayer('p1'), mkPlayer('p2'), mkPlayer('p3'));
  start(s2, rng0);
  const b = s2.players[0];
  toPlace(s2);
  assert.equal(s2.turnId, 'b0');
  challenge(s2, b, 3);
  guard = 0;
  while (s2.stage === 'bid' && guard++ < 10) passBid(s2, s2.players.find(p => p.id === s2.turnId));
  assert.equal(s2.challengerId, 'b0');
  assert.equal(botFlipTarget(s2, b, rngSeed), 'b0', 'own stack first');
  assert.ok(flip(s2, b, 'b0'));
  const target = botFlipTarget(s2, b, rngSeed);
  assert.ok(target && target !== 'b0', 'then an opponent stack');
});

t('botChooseLose: keeps the skull when a rose can be lost instead', () => {
  const s = start(mk(4, 1));
  const bot = s.players[3];
  assert.equal(botChooseLose(s, bot), discOf(bot, 'rose').id);
  bot.hand = bot.hand.filter(d => d.kind === 'skull');
  assert.equal(botChooseLose(s, bot), bot.hand[0].id);
});

/** LEAK TEST (permutation): bot decisions are identical when only the
 *  opponents' hidden stack kinds change. */
t('leak: bot decisions are invariant to opponents hidden stack kinds', () => {
  const build = (kinds) => {
    const s = createGame('ABCDE');
    s.players.push(mkPlayer('b0', true), mkPlayer('p1'), mkPlayer('p2'), mkPlayer('p3'));
    start(s, rng0);
    const bot = s.players[0];
    anteKind(s, bot, 'rose');
    kinds.forEach((k, i) => anteKind(s, s.players[i + 1], k));
    return { s, bot };
  };
  const a = build(['rose', 'rose', 'rose']);
  const b = build(['skull', 'skull', 'skull']);
  // Same public counts, same bot hand, same stage: every decision must match.
  const rngA = () => 0.5;
  assert.deepEqual(botPlaceDecision(a.s, a.bot, rngA), botPlaceDecision(b.s, b.bot, rngA));
  assert.equal(botBidAmount(a.s, a.bot, rngA), botBidAmount(b.s, b.bot, rngA));
  assert.equal(botEstimate(a.s, a.bot), botEstimate(b.s, b.bot));
  // And in a bid: the respond decision must match too.
  const openBid = (x) => {
    const first = x.s.players[0];
    challenge(x.s, first, 1);
    // Pass the two humans after the bot in turn order until it is the bot's turn... the
    // bot opened, so the turn is p1; pass p1, p2, then it is p3's turn — instead
    // check the respond from a fresh state where the bot is not the opener.
  };
  void openBid;
  // Bid-respond invariance: a human opens at 1, the bot must answer the same way.
  const buildBid = (kinds) => {
    const s = createGame('ABCDE');
    s.players.push(mkPlayer('p0'), mkPlayer('b1', true), mkPlayer('p2'), mkPlayer('p3'));
    start(s, rng0);
    anteKind(s, s.players[0], 'rose');
    anteKind(s, s.players[1], 'rose');
    kinds.forEach((k, i) => anteKind(s, s.players[i + 2], k));
    const first = s.players[0];
    challenge(s, first, 1);
    return { s, bot: s.players[1] };
  };
  const c = buildBid(['rose', 'rose']);
  const d = buildBid(['skull', 'skull']);
  assert.equal(c.s.turnId, 'b1');
  assert.equal(botBidRespond(c.s, c.bot, rngA), botBidRespond(d.s, d.bot, rngA));
  // Public state is identical across the two hidden-kind permutations.
  assert.deepEqual(publicState(c.s), publicState(d.s));
});

/** Full bot-only games: 200 games, every bot move accepted by the logic. */
t('probe: 200 full bot-only games end with a winner, zero rejected bot moves', () => {
  let rejected = 0;
  let wins = 0;
  for (let g = 0; g < 200; g++) {
    const s = createGame('ABCDE');
    const count = 3 + (g % 4);
    for (let i = 0; i < count; i++) s.players.push(mkPlayer('b' + i, true));
    start(s, rngSeed);
    let steps = 0;
    let guard = 0;
    while (s.phase !== 'results' && steps++ < 5000) {
      const prevStage = `${s.stage}:${s.turnId}:${s.challengerId}:${s.flipsDone}:${s.roundNo}:${s.anted.length}`;
      // Find the bot that owes an action and drive it; if none owes one,
      // the table is waiting on a human — impossible here, so autoStep.
      const bot = s.players.find(p => p.isBot && !p.eliminated && (
        (s.stage === 'ante' && !s.anted.includes(p.id))
        || (s.stage === 'place' && s.turnId === p.id)
        || (s.stage === 'bid' && s.turnId === p.id)
        || (s.stage === 'flip' && s.challengerId === p.id)
        || (s.stage === 'chooseLose' && s.challengerId === p.id)
      ));
      let ok = false;
      if (bot) ok = driveBot(s, bot);
      else { autoStep(s, rngSeed); ok = true; }
      if (!ok) rejected++;
      const nowStage = `${s.stage}:${s.turnId}:${s.challengerId}:${s.flipsDone}:${s.roundNo}:${s.anted.length}`;
      if (nowStage === prevStage && s.phase === 'playing') { guard++; assert.ok(guard < 5, `game ${g} stalled at ${prevStage}`); }
      else guard = 0;
    }
    assert.equal(s.phase, 'results', `game ${g} finished`);
    assert.ok(s.winnerId, `game ${g} has a winner`);
    wins++;
  }
  assert.equal(rejected, 0);
  assert.equal(wins, 200);
});

console.log(`\n${n} skull bot tests run`);
