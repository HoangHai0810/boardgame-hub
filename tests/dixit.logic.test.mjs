// Dixit logic tests.
// Run: ./client/node_modules/.bin/esbuild games/dixit/logic.ts --bundle --format=esm --outfile=games/dixit/logic.mjs
//      ./client/node_modules/.bin/esbuild games/dixit/bots.ts --bundle --format=esm --outfile=games/dixit/bots.mjs
//      ./client/node_modules/.bin/esbuild games/dixit/cards.ts --bundle --format=esm --outfile=games/dixit/cards.mjs
//      node tests/dixit.logic.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, startError, clue, submit, vote, continueRound,
  autoStep, publicState, privateState, addBot, skipStoryteller,
  advanceFromReveal,
  MIN_PLAYERS, MAX_PLAYERS, DECK_SIZE, HAND_SIZE, HAND_SIZE_3P,
  handSizeFor, submitCountFor, pendingSubmitters, pendingVoters,
  tagMatchScore,
} from '../games/dixit/logic.mjs';
import { CARDS, CARD_BY_ID } from '../games/dixit/cards.mjs';
import { botClue, botSubmit, botVote } from '../games/dixit/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
const rngHalf = () => 0.5;
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], score: 0 });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const storyteller = (s) => s.players.find(p => p.id === s.storytellerId);
const byId2 = (s, id) => s.players.find(p => p.id === id);
const others = (s) => s.players.filter(p => p.id !== s.storytellerId);
const setHand = (s, id, cardIds) => {
  const p = s.players.find(x => x.id === id);
  p.hand = cardIds.map(cid => ({ id: cid }));
};
const doClue = (s, text = 'mơ') => {
  const st = storyteller(s);
  const cardId = st.hand[0].id;
  assert.ok(clue(s, st, cardId, text));
  return cardId;
};
const doSubmitAll = (s) => {
  for (const p of others(s)) {
    const want = submitCountFor(s.players.length);
    const ids = p.hand.slice(0, want).map(c => c.id);
    assert.ok(submit(s, p, ids), `${p.id} submits`);
  }
};
const storySlot = (s) => s.table.find(t => t.ownerId === s.storytellerId).slot;
const voteAllFor = (s, slotFn) => {
  for (const p of others(s)) {
    const slot = slotFn(p);
    assert.ok(vote(s, p, slot), `${p.id} votes ${slot}`);
  }
};

// ---- deck / setup ----
t('deck: 48 unique cards, every card has vi+en tags', () => {
  assert.equal(CARDS.length, DECK_SIZE);
  assert.equal(new Set(CARDS.map(c => c.id)).size, DECK_SIZE);
  for (const c of CARDS) {
    assert.ok(c.tagsVi.length >= 3 && c.tagsEn.length >= 3, c.id);
    assert.ok(CARD_BY_ID[c.id] === c);
  }
});
t('startError: fewer than 3 players cannot start', () => {
  const s = mk(2);
  assert.equal(startError(s), 'needPlayers');
  assert.equal(startError(mk(3)), null);
});
t('deal 4p: 6 each, 24 left in deck, stage clue, storyteller set', () => {
  const s = start(mk(4));
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'clue');
  for (const p of s.players) assert.equal(p.hand.length, HAND_SIZE);
  assert.equal(s.deck.length, DECK_SIZE - 4 * HAND_SIZE);
  assert.ok(s.storytellerId);
  assert.equal(s.turnId, s.storytellerId);
  assert.equal(s.roundNo, 1);
});
t('deal 3p: 7 each (official 3-player hand)', () => {
  const s = start(mk(3));
  for (const p of s.players) assert.equal(p.hand.length, HAND_SIZE_3P);
  assert.equal(s.deck.length, DECK_SIZE - 3 * HAND_SIZE_3P);
});
t('deal 8p: 6 each, draw pile empty at start', () => {
  const s = start(mk(8));
  for (const p of s.players) assert.equal(p.hand.length, HAND_SIZE);
  assert.equal(s.deck.length, 0);
});
t('handSizeFor/submitCountFor: 3p is the special case', () => {
  assert.equal(handSizeFor(3), 7);
  assert.equal(handSizeFor(4), 6);
  assert.equal(submitCountFor(3), 2);
  assert.equal(submitCountFor(5), 1);
});

// ---- clue stage ----
t('clue: valid clue stores text, removes card, opens submit', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const before = st.hand.length;
  const cardId = doClue(s, 'bay lên');
  assert.equal(s.clue, 'bay lên');
  assert.equal(s.storytellerCardId, cardId);
  assert.equal(st.hand.length, before - 1);
  assert.equal(s.stage, 'submit');
  assert.equal(s.turnId, null);
});
t('clue rejected: not the storyteller, empty clue, >80 chars, card not in hand', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const other = others(s)[0];
  assert.equal(clue(s, other, other.hand[0].id, 'x'), false);
  assert.equal(clue(s, st, st.hand[0].id, '   '), false);
  assert.equal(clue(s, st, st.hand[0].id, 'x'.repeat(81)), false);
  assert.equal(clue(s, st, 'dixit-99', 'x'), false);
  assert.equal(s.stage, 'clue');
});

// ---- submit stage ----
t('submit: 1 card each at 4p, table of 4 once everyone submitted', () => {
  const s = start(mk(4));
  doClue(s);
  const o = others(s);
  assert.ok(submit(s, o[0], [o[0].hand[0].id]));
  assert.equal(s.stage, 'submit');
  assert.equal(pendingSubmitters(s).length, 2);
  assert.equal(submit(s, o[0], [o[0].hand[0].id]), false, 'no second submit');
  assert.equal(submit(s, storyteller(s), [storyteller(s).hand[0].id]), false, 'storyteller cannot submit');
  for (const p of o.slice(1)) {
    const ids = p.hand.slice(0, 1).map(c => c.id);
    assert.ok(submit(s, p, ids), `${p.id} submits`);
  }
  assert.equal(s.stage, 'vote');
  assert.equal(s.table.length, 4);
  assert.deepEqual(s.table.map(x => x.slot).sort(), [1, 2, 3, 4]);
  assert.ok(s.table.some(x => x.ownerId === s.storytellerId));
});
t('submit 3p: each non-storyteller submits 2, table of 5', () => {
  const s = start(mk(3));
  doClue(s);
  for (const p of others(s)) {
    const ids = p.hand.slice(0, 2).map(c => c.id);
    assert.ok(submit(s, p, ids));
  }
  assert.equal(s.stage, 'vote');
  assert.equal(s.table.length, 5);
});
t('submit rejected: wrong count, duplicate cards, card not in hand', () => {
  const s = start(mk(4));
  doClue(s);
  const o = others(s)[0];
  assert.equal(submit(s, o, []), false);
  assert.equal(submit(s, o, [o.hand[0].id, o.hand[1].id]), false);
  assert.equal(submit(s, o, [o.hand[0].id, o.hand[0].id]), false);
  assert.equal(submit(s, o, ['dixit-99']), false);
});

// ---- vote stage ----
t('vote: valid votes recorded; own card, storyteller, double vote, bad slot rejected', () => {
  const s = start(mk(4));
  doClue(s);
  doSubmitAll(s);
  const ss = storySlot(s);
  const o = others(s);
  const ownSlot = s.table.find(x => x.ownerId === o[0].id).slot;
  assert.equal(vote(s, o[0], ownSlot), false, 'cannot vote own card');
  assert.equal(vote(s, storyteller(s), ss), false, 'storyteller cannot vote');
  assert.equal(vote(s, o[0], 99), false, 'bad slot');
  assert.ok(vote(s, o[0], ss));
  assert.equal(vote(s, o[0], ss), false, 'no double vote');
  assert.equal(pendingVoters(s).length, 2);
});
t('vote ends the round: last vote triggers scoring + reveal', () => {
  const s = start(mk(4));
  doClue(s);
  doSubmitAll(s);
  voteAllFor(s, () => storySlot(s));
  assert.equal(s.stage, 'reveal');
  assert.ok(s.lastRound);
  assert.ok(s.turnEndsAt && s.turnEndsAt > Date.now());
});

// ---- scoring ----
function riggedRound(s, voteSlots) {
  // Play one round where the storyteller's card is known and votes are
  // given as a function of (player, storySlot, table).
  doClue(s);
  doSubmitAll(s);
  for (const p of others(s)) assert.ok(vote(s, p, voteSlots(p, storySlot(s), s)));
  return s.lastRound;
}
t('scoring: some-but-not-all correct -> storyteller 3, correct voters 3', () => {
  const s = start(mk(4));
  riggedRound(s, (p, ss) => (p.id === 'p1' ? ss : s.table.find(x => x.ownerId !== s.storytellerId && x.ownerId !== p.id).slot));
  // p1 voted the story card; the other two voters voted decoys (or the story card too — recount from the record).
  const rec = s.lastRound;
  const stGain = rec.gains.find(g => g.playerId === s.storytellerId);
  assert.ok(stGain && stGain.points >= 3, 'storyteller scores');
  // The record keeps the table (with owners) after scoring cleared it.
  const storySlotNo = rec.table.find(x => x.ownerId === s.storytellerId).slot;
  const correctVoters = others(s).filter(p => s.votes[p.id] === storySlotNo);
  for (const p of correctVoters) {
    const g = rec.gains.find(x => x.playerId === p.id);
    assert.ok(g && g.points >= 3, `${p.id} scores 3+`);
  }
  assert.equal(s.players.find(p => p.id === s.storytellerId).score, stGain.points);
});
t('scoring: everyone correct -> storyteller 0, others 2 each (+ decoy)', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const before = Object.fromEntries(s.players.map(p => [p.id, p.score]));
  riggedRound(s, (_p, ss) => ss);
  assert.equal(s.players.find(p => p.id === st.id).score - before[st.id], 0);
  for (const p of others(s)) {
    assert.ok(s.players.find(x => x.id === p.id).score - before[p.id] >= 2, `${p.id} gets 2+`);
  }
});
t('scoring: nobody correct -> storyteller 0, others 2 each (+ decoy)', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const before = Object.fromEntries(s.players.map(p => [p.id, p.score]));
  riggedRound(s, (p, ss, stt) => stt.table.find(x => x.ownerId !== stt.storytellerId && x.ownerId !== p.id).slot);
  assert.equal(s.players.find(p => p.id === st.id).score - before[st.id], 0);
  for (const p of others(s)) {
    assert.ok(s.players.find(x => x.id === p.id).score - before[p.id] >= 2, `${p.id} gets 2+`);
  }
});
t('scoring: decoy bonus +1 per vote on your own card', () => {
  const s = start(mk(4));
  // Make p1 vote for p2's card and p2 vote for p1's card; p3 votes the story card.
  const st = storyteller(s);
  doClue(s);
  doSubmitAll(s);
  const o = others(s);
  const slotOf = (pid) => s.table.find(x => x.ownerId === pid).slot;
  assert.ok(vote(s, o[0], slotOf(o[1].id)));
  assert.ok(vote(s, o[1], slotOf(o[0].id)));
  assert.ok(vote(s, o[2], storySlot(s)));
  const rec = s.lastRound;
  const g0 = rec.gains.find(g => g.playerId === o[0].id);
  const g1 = rec.gains.find(g => g.playerId === o[1].id);
  assert.ok(g0 && g0.decoyVotes === 1 && g0.points >= 1, 'p1 decoy +1');
  assert.ok(g1 && g1.decoyVotes === 1 && g1.points >= 1, 'p2 decoy +1');
  assert.ok(rec.gains.find(g => g.playerId === st.id), 'storyteller gains (some correct)');
});

// ---- rounds / refill / endgame ----
t('continueRound: storyteller passes left, hands refilled, round 2', () => {
  const s = start(mk(4));
  const first = s.storytellerId;
  riggedRound(s, (_p, ss) => ss);
  assert.ok(continueRound(s, storyteller(s)));
  assert.equal(s.roundNo, 2);
  assert.equal(s.stage, 'clue');
  assert.notEqual(s.storytellerId, first);
  for (const p of s.players) assert.equal(p.hand.length, HAND_SIZE);
  assert.equal(s.clue, null);
  assert.equal(s.table.length, 0);
});
t('continueRound rejected when not the storyteller or not reveal', () => {
  const s = start(mk(4));
  assert.equal(continueRound(s, others(s)[0]), false);
  riggedRound(s, (_p, ss) => ss);
  assert.equal(continueRound(s, others(s)[0]), false);
});
t('refill reshuffles the discard when the draw pile is empty (8p)', () => {
  const s = start(mk(8));
  assert.equal(s.deck.length, 0);
  riggedRound(s, (_p, ss) => ss);
  assert.ok(continueRound(s, storyteller(s)));
  for (const p of s.players) assert.equal(p.hand.length, HAND_SIZE, `${p.id} refilled to 6`);
  assert.equal(s.deck.length + s.discard.length, DECK_SIZE - 8 * HAND_SIZE);
});
t('endgame: reaching 30 ends the game at continue; ties share the win', () => {
  const s = start(mk(4));
  s.players[0].score = 28;
  s.players[1].score = 28;
  // p0 is the storyteller (rng0): some-but-not-all -> storyteller +3
  // and the one correct voter +3, so p0 and p1 tie at 31. The other two
  // voters cross-vote each other's decoys (never p1's card, or p1's
  // decoy points would break the tie).
  const slotOf = (pid) => s.table.find(x => x.ownerId === pid).slot;
  riggedRound(s, (p, ss, stt) => (p.id === 'p1' ? ss : p.id === 'p2' ? slotOf('p3') : slotOf('p2')));
  assert.equal(s.ending, true);
  assert.ok(continueRound(s, storyteller(s)));
  assert.equal(s.phase, 'results');
  assert.deepEqual(new Set(s.winnerIds), new Set(['p0', 'p1']));
});
t('endgame: highest total wins when only one reaches 30', () => {
  const s = start(mk(4));
  s.players[2].score = 29;
  riggedRound(s, (_p, ss) => ss);
  assert.ok(continueRound(s, storyteller(s)));
  assert.equal(s.phase, 'results');
  assert.deepEqual(s.winnerIds, ['p2']);
});

// ---- timeouts / disconnect defaults ----
t('autoStep clue: random card + one of its tags as the clue', () => {
  const s = start(mk(4));
  autoStep(s, rng0, 'vi');
  assert.equal(s.stage, 'submit');
  assert.ok(s.clue);
  const card = CARD_BY_ID[s.storytellerCardId];
  assert.ok(card.tagsVi.includes(s.clue) || card.tagsEn.includes(s.clue), `clue "${s.clue}" is a tag`);
});
t('autoStep submit+vote: timeout defaults finish the round', () => {
  const s = start(mk(4));
  autoStep(s, rng0, 'vi'); // clue
  autoStep(s, rng0, 'vi'); // submit all
  assert.equal(s.stage, 'vote');
  autoStep(s, rng0, 'vi'); // vote all
  assert.equal(s.stage, 'reveal');
  autoStep(s, rng0, 'vi'); // continue
  assert.equal(s.stage, 'clue');
  assert.equal(s.roundNo, 2);
});
t('autoStep onlyId: disconnect defaults one player, others still pending', () => {
  const s = start(mk(4));
  doClue(s);
  const o = others(s);
  autoStep(s, rng0, 'vi', o[0].id);
  assert.ok(s.submissions[o[0].id], 'disconnected player defaulted');
  assert.equal(pendingSubmitters(s).length, 2, 'others still owe a card');
  assert.equal(s.stage, 'submit');
});
t('autoStep reveal: continues without a button press', () => {
  const s = start(mk(4));
  riggedRound(s, (_p, ss) => ss);
  autoStep(s, rng0, 'vi');
  assert.equal(s.stage, 'clue');
  assert.equal(s.roundNo, 2);
});
t('skipStoryteller: a disconnected storyteller passes the role left', () => {
  const s = start(mk(4));
  const first = s.storytellerId;
  storyteller(s).connected = false;
  assert.ok(skipStoryteller(s));
  assert.notEqual(s.storytellerId, first);
  assert.equal(s.turnId, s.storytellerId);
  assert.equal(s.stage, 'clue');
  assert.ok(byId2(s, s.storytellerId).connected);
});
t('skipStoryteller: no-op while the storyteller is connected', () => {
  const s = start(mk(4));
  assert.equal(skipStoryteller(s), false);
});
t('advanceFromReveal: works even when the storyteller disconnected', () => {
  const s = start(mk(4));
  riggedRound(s, (_p, ss) => ss);
  storyteller(s).connected = false;
  assert.ok(advanceFromReveal(s, rng0));
  assert.equal(s.stage, 'clue');
  assert.equal(s.roundNo, 2);
});

// ---- state views / leaks ----
t('publicState never leaks hands, storyteller card, owners or votes before reveal', () => {
  const s = start(mk(4));
  doClue(s);
  doSubmitAll(s);
  const pub = publicState(s);
  const json = JSON.stringify(pub);
  // No hand contents: the storyteller's played card id must not appear
  // anywhere except the table (where it is face up, owner hidden).
  for (const p of s.players) {
    for (const c of p.hand) assert.ok(!json.includes(`"${c.id}"`), `hand card ${c.id} leaked`);
  }
  assert.ok(!('storytellerCardId' in pub), 'no storytellerCardId key');
  for (const slot of pub.table) {
    assert.equal(slot.ownerId, null, 'owner hidden during vote');
    assert.equal(slot.votes, 0, 'vote counts hidden during vote');
  }
  assert.ok(!('votes' in pub), 'no votes map before reveal');
  const st = storyteller(s);
  const priv = privateState(s, st);
  assert.equal(priv.myStorytellerCard, s.storytellerCardId);
  assert.equal(priv.hand.length, st.hand.length);
  const other = others(s)[0];
  const privO = privateState(s, other);
  assert.equal(privO.myStorytellerCard, null);
  assert.equal(privO.myVote, null);
  assert.deepEqual(privO.mySubmitted, s.submissions[other.id]);
});
t('publicState at reveal shows owners, votes and gains', () => {
  const s = start(mk(4));
  riggedRound(s, (_p, ss) => ss);
  const pub = publicState(s);
  assert.ok(pub.table.every(x => x.ownerId), 'owners revealed');
  assert.ok(pub.lastRound);
  assert.equal(pub.lastRound.table.length, 4);
});

// ---- tag matching ----
t('tagMatchScore: diacritic-insensitive, multi-word tags', () => {
  assert.ok(tagMatchScore('dixit-01', 'cá voi', 'vi') >= 1);
  assert.ok(tagMatchScore('dixit-01', 'CA VOI', 'vi') >= 1, 'case + diacritics ignored');
  assert.ok(tagMatchScore('dixit-01', 'whale', 'en') >= 1);
  assert.equal(tagMatchScore('dixit-01', 'whale', 'vi'), 0, 'wrong language does not match');
  assert.equal(tagMatchScore('dixit-01', 'zebra', 'en'), 0);
  assert.ok(tagMatchScore('dixit-02', 'nhà sao', 'vi') >= 2, 'two matching words');
});

// ---- full-game simulation ----
t('200 simulated games (autoStep-driven) all finish', () => {
  let seed = 12345;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let g = 0; g < 200; g++) {
    const s = mk(3 + (g % 6));
    startGame(s, rng);
    let steps = 0;
    while (s.phase !== 'results' && steps < 500) {
      autoStep(s, rng, 'vi');
      steps++;
    }
    assert.equal(s.phase, 'results', `game ${g} finished`);
    assert.ok(s.winnerIds.length >= 1);
    assert.ok(s.rounds.length >= 1);
  }
});
t('bots can drive a full game through the validated actions', () => {
  const s = start(mk(5));
  let steps = 0;
  while (s.phase !== 'results' && steps < 500) {
    if (s.stage === 'clue') {
      const b = storyteller(s);
      const c = botClue(s, b, 'vi', rngHalf);
      assert.ok(c && clue(s, b, c.cardId, c.text));
    } else if (s.stage === 'submit') {
      for (const p of pendingSubmitters(s)) {
        const sub = botSubmit(s, p, s.clue ?? '', 'vi', rngHalf);
        assert.ok(sub && submit(s, p, sub.cardIds));
      }
    } else if (s.stage === 'vote') {
      for (const p of pendingVoters(s)) {
        const v = botVote(s, p, s.clue ?? '', 'vi', rngHalf);
        assert.ok(v && vote(s, p, v.slot));
      }
    } else if (s.stage === 'reveal') {
      assert.ok(continueRound(s, storyteller(s)));
    }
    steps++;
  }
  assert.equal(s.phase, 'results');
});

console.log(`\n${n} tests`);
