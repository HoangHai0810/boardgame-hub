// Just One engine unit tests.
// Run: ./client/node_modules/.bin/esbuild games/just-one/logic.ts --bundle --format=esm --outfile=games/just-one/logic.mjs
//      node tests/just-one.logic.test.mjs   (delete games/just-one/logic.mjs afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, pickNumber, submitClue, guess, pass,
  runCompare, advanceCompare, autoStep, abandonRound, startError, allCluesIn,
  drawDeck, clueError, answersMatch, normClue, scoreRating,
  publicState, privateState, wordsConflict,
  WORDS_VI, WORDS_EN,
  MIN_PLAYERS, MAX_PLAYERS, DECK_SIZE, WORDS_PER_CARD, COMPARE_MS,
} from '../games/just-one/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: stable shuffle, first guesser = players[0].
const rng0 = () => 0;
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true });
const mk = (count = 5, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const guesser = (s) => s.players.find(p => p.id === s.guesserId);
const writersOf = (s) => s.players.filter(p => p.id !== s.guesserId);
const slots = (s) => (s.players.length <= 4 ? 2 : 1);
/** Drive one round's clue stage: every writer submits distinct safe clues. */
const writeAllClues = (s, tag = 'goiy') => {
  for (const w of writersOf(s)) {
    for (let slot = 0; slot < slots(s); slot++) {
      const ok = submitClue(s, w, `${tag}-${w.id}-${slot}`, slot);
      assert.ok(ok, `clue ${w.id}/${slot} accepted`);
    }
  }
};
const pickAndWrite = (s, num = 3) => {
  assert.ok(pickNumber(s, guesser(s), num), 'pick accepted');
  writeAllClues(s);
  assert.equal(s.stage, 'compare');
  advanceCompare(s);
  assert.equal(s.stage, 'guess');
};
const mysteryOf = (s) => s.currentCard[s.mysteryIndex];

// ---- word banks / deck ----
t('word banks: 400 words each, no exact duplicates', () => {
  assert.equal(WORDS_VI.length, 400);
  assert.equal(WORDS_EN.length, 400);
  assert.equal(new Set(WORDS_VI).size, 400);
  assert.equal(new Set(WORDS_EN).size, 400);
});

t('drawDeck: 13 cards x 5 distinct words, no syllable conflict inside a card', () => {
  let seed = 4242;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 200; g++) {
    const deck = drawDeck(rng, g % 2 === 0 ? 'vi' : 'en');
    assert.equal(deck.length, DECK_SIZE);
    const all = deck.flat();
    assert.equal(all.length, 65);
    assert.equal(new Set(all).size, 65);
    for (const card of deck) {
      assert.equal(card.length, WORDS_PER_CARD);
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
        assert.ok(!wordsConflict(card[i], card[j]), `${card[i]} vs ${card[j]}`);
      }
    }
  }
});

t('startError: fewer than 3 players cannot start', () => {
  assert.equal(startError(mk(2)), 'needPlayers');
  assert.equal(startError(mk(3)), null);
  assert.equal(startError(mk(7)), null);
});

t('startGame: deck 13, stage pick, first guesser set, slots 1 at 5p / 2 at 3p', () => {
  const s5 = start(mk(5));
  assert.equal(s5.phase, 'playing');
  assert.equal(s5.stage, 'pick');
  assert.equal(s5.deck.length, 12); // top card dealt
  assert.equal(s5.currentCard.length, 5);
  assert.equal(s5.guesserId, 'p0'); // rng0 -> first player
  assert.equal(s5.slotsThisRound, 1);
  const s3 = start(mk(3));
  assert.equal(s3.slotsThisRound, 2);
  const s4 = start(mk(4));
  assert.equal(s4.slotsThisRound, 2);
});

t('pickNumber: only the guesser, 1-5, opens the clue stage', () => {
  const s = start(mk(5));
  assert.equal(pickNumber(s, writersOf(s)[0], 2), false);
  assert.equal(pickNumber(s, guesser(s), 0), false);
  assert.equal(pickNumber(s, guesser(s), 6), false);
  assert.equal(pickNumber(s, guesser(s), 2), true);
  assert.equal(s.mysteryIndex, 1);
  assert.equal(s.stage, 'clue');
  assert.equal(pickNumber(s, guesser(s), 3), false); // already picked
});

t('clueError: empty / too long / mystery word / duplicate slot', () => {
  const s = start(mk(3));
  pickNumber(s, guesser(s), 1);
  const w = writersOf(s)[0];
  const mystery = mysteryOf(s);
  assert.equal(clueError(s, w, '', 0), 'empty');
  assert.equal(clueError(s, w, 'x'.repeat(31), 0), 'tooLong');
  assert.equal(clueError(s, w, mystery, 0), 'mystery');
  // A clue containing the mystery word as one of its syllables is blocked too.
  assert.equal(clueError(s, w, mystery + ' xyz', 0), 'mystery');
  // Fully undiacriticed input is compared stripped.
  const stripped = mystery.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/ơ/g, 'o').replace(/ư/g, 'u');
  if (stripped !== mystery.toLowerCase()) assert.equal(clueError(s, w, stripped, 0), 'mystery');
  // A different real word is fine.
  assert.equal(clueError(s, w, 'goiy-an-toan', 0), null);
  // 3-player format: the writer's two clues must differ.
  assert.ok(submitClue(s, w, 'mot-hai', 0));
  assert.equal(clueError(s, w, 'mot-hai', 1), 'duplicate');
  assert.equal(clueError(s, w, 'MOT-HAI', 1), 'duplicate');
  assert.equal(submitClue(s, w, 'mot-hai', 1), false);
  assert.ok(submitClue(s, w, 'ba-bon', 1));
});

t('allCluesIn: 3p needs 2 clues per writer, 5p needs 1', () => {
  const s3 = start(mk(3));
  pickNumber(s3, guesser(s3), 1);
  const w3 = writersOf(s3);
  assert.equal(allCluesIn(s3), false);
  submitClue(s3, w3[0], 'a-mot', 0);
  assert.equal(allCluesIn(s3), false); // w3[0] still owes slot 1
  submitClue(s3, w3[0], 'a-hai', 1);
  assert.equal(allCluesIn(s3), false); // w3[1] owes both
  submitClue(s3, w3[1], 'b-mot', 0);
  submitClue(s3, w3[1], 'b-hai', 1);
  assert.equal(allCluesIn(s3), true);
  assert.equal(s3.stage, 'compare'); // last clue triggers compare
  const s5 = start(mk(5));
  pickNumber(s5, guesser(s5), 1);
  for (const w of writersOf(s5).slice(0, 3)) submitClue(s5, w, 'x-' + w.id, 0);
  assert.equal(allCluesIn(s5), false);
  submitClue(s5, writersOf(s5)[3], 'x-p4', 0);
  assert.equal(allCluesIn(s5), true);
});

t('compare: duplicate clues (verbatim + diacritic-stripped) cancel in pairs', () => {
  const s = start(mk(5));
  pickNumber(s, guesser(s), 1);
  const ws = writersOf(s);
  // Two writers write the same word, one writes it without diacritics,
  // one writes something unique.
  assert.ok(submitClue(s, ws[0], 'Mưa rào', 0));
  assert.ok(submitClue(s, ws[1], 'mưa rào', 0));
  assert.ok(submitClue(s, ws[2], 'mua rao', 0)); // stripped match -> cancels too
  assert.ok(submitClue(s, ws[3], 'nang-vang', 0));
  assert.equal(s.stage, 'compare');
  const cancelled = s.clues.filter(c => c.cancelled).map(c => c.by).sort();
  assert.deepEqual(cancelled, ['p1', 'p2', 'p3']);
  const surviving = s.clues.filter(c => !c.cancelled);
  assert.equal(surviving.length, 1);
  assert.equal(surviving[0].text, 'nang-vang');
  assert.ok(s.compareEndsAt !== null && s.compareEndsAt > Date.now());
  assert.equal(COMPARE_MS, 2600);
});

t('all clues cancelled: card lost, round ends at once, no guess stage', () => {
  const s = start(mk(5));
  const g0 = s.guesserId;
  pickNumber(s, guesser(s), 1);
  const ws = writersOf(s);
  for (const w of ws) submitClue(s, w, 'giong-nhau', 0);
  assert.equal(s.stage, 'compare');
  advanceCompare(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'pick'); // next round already dealt
  assert.equal(s.won.length, 0);
  assert.equal(s.lostCount, 1);
  assert.equal(s.deck.length, 11);
  assert.equal(s.rounds.length, 1);
  assert.equal(s.rounds[0].outcome, 'allCancelled');
  assert.notEqual(s.guesserId, g0); // rotated left
});

t('correct guess: +1, card won, deck -1, guesser rotates left', () => {
  const s = start(mk(5));
  const g0 = s.guesserId;
  pickAndWrite(s, 2);
  const m = mysteryOf(s);
  const out = guess(s, guesser(s), m);
  assert.equal(out, 'correct');
  assert.equal(s.won.length, 1);
  assert.equal(s.lostCount, 0);
  assert.equal(s.deck.length, 11);
  assert.equal(s.rounds[0].outcome, 'correct');
  assert.equal(s.rounds[0].mysteryWord, m);
  assert.equal(s.guesserId, 'p1'); // p0 -> p1 (left)
  assert.notEqual(s.guesserId, g0);
  assert.equal(s.stage, 'pick');
});

t('wrong guess: loses this card AND the top deck card', () => {
  const s = start(mk(5));
  pickAndWrite(s, 2);
  const out = guess(s, guesser(s), 'sai-be-bet');
  assert.equal(out, 'wrong');
  assert.equal(s.won.length, 0);
  assert.equal(s.lostCount, 2);
  assert.equal(s.deck.length, 10); // 12 - 1 dealt next - 1 extra lost
  assert.equal(s.rounds[0].outcome, 'wrong');
});

t('wrong guess on the last card: removes a previously won card instead', () => {
  const s = start(mk(5));
  // Win the first two rounds, then force the deck down to the last card.
  for (let r = 0; r < 2; r++) {
    pickAndWrite(s, 1);
    assert.equal(guess(s, guesser(s), mysteryOf(s)), 'correct');
  }
  assert.equal(s.won.length, 2);
  // Burn the deck to the last card by passing rounds.
  while (s.deck.length > 0) {
    pickAndWrite(s, 1);
    assert.ok(pass(s, guesser(s)));
  }
  assert.equal(s.deck.length, 0); // the card in play is the last one
  const wonBefore = s.won.length;
  pickAndWrite(s, 1);
  assert.equal(guess(s, guesser(s), 'sai-be-bet'), 'wrong');
  assert.equal(s.won.length, wonBefore - 1); // a won card was removed
  assert.equal(s.phase, 'results'); // deck empty -> game over
});

t('pass: only this card is lost', () => {
  const s = start(mk(5));
  pickAndWrite(s, 4);
  assert.ok(pass(s, guesser(s)));
  assert.equal(s.won.length, 0);
  assert.equal(s.lostCount, 1);
  assert.equal(s.deck.length, 11);
  assert.equal(s.rounds[0].outcome, 'pass');
});

t('answersMatch: diacritics respected, undiacriticed input matches stripped', () => {
  assert.equal(answersMatch('chó', 'chó'), true);
  assert.equal(answersMatch('chó', 'CHÓ'), true);
  assert.equal(answersMatch('chó', 'cho'), true); // no diacritics typed -> stripped match
  assert.equal(answersMatch('chó', 'chợ'), false); // different word, diacritics kept
  assert.equal(answersMatch('chợ', 'cho'), true);
  assert.equal(answersMatch('cá sấu', 'cá sấu'), true);
  assert.equal(answersMatch('cá sấu', 'ca sau'), true);
  assert.equal(answersMatch('cá sấu', 'cá'), false);
  assert.equal(answersMatch('mưa', ''), false);
});

t('normClue: case/space/diacritic-insensitive', () => {
  assert.equal(normClue('Mưa  Rào'), normClue('mua rao'));
  assert.equal(normClue('  Xanh '), 'xanh');
});

t('scoreRating follows the rulebook scale', () => {
  assert.equal(scoreRating(13), 'perfect');
  assert.equal(scoreRating(12), 'impressive');
  assert.equal(scoreRating(11), 'veryGood');
  assert.equal(scoreRating(10), 'good');
  assert.equal(scoreRating(9), 'good');
  assert.equal(scoreRating(8), 'average');
  assert.equal(scoreRating(7), 'average');
  assert.equal(scoreRating(6), 'notBad');
  assert.equal(scoreRating(4), 'notBad');
  assert.equal(scoreRating(3), 'eek');
  assert.equal(scoreRating(0), 'eek');
});

t('guesser rotation skips disconnected players', () => {
  const s = start(mk(5));
  pickAndWrite(s, 1);
  guess(s, guesser(s), mysteryOf(s)); // p0 -> p1
  assert.equal(s.guesserId, 'p1');
  s.players.find(p => p.id === 'p2').connected = false;
  pickAndWrite(s, 1);
  guess(s, guesser(s), mysteryOf(s)); // p1 -> p3 (p2 skipped)
  assert.equal(s.guesserId, 'p3');
});

t('leak: guesser publicState has no card words, mystery word or cancelled clues', () => {
  const s = start(mk(5));
  pickNumber(s, guesser(s), 2);
  const ws = writersOf(s);
  submitClue(s, ws[0], 'trung-nhau', 0);
  submitClue(s, ws[1], 'trung-nhau', 0);
  submitClue(s, ws[2], 'song-sot', 0);
  submitClue(s, ws[3], 'con-lai', 0);
  const pub = publicState(s);
  const blob = JSON.stringify(pub);
  const mystery = mysteryOf(s);
  assert.ok(!blob.includes(mystery), 'mystery word leaked into public state');
  for (const w of s.currentCard) assert.ok(!blob.includes(w), `card word "${w}" leaked`);
  assert.ok(!blob.includes('trung-nhau'), 'cancelled clue leaked into public state');
  // During compare the guesser does not even see surviving clues.
  assert.equal(pub.survivingClues.length, 0);
  assert.equal(pub.mysteryIndex, 1); // the announced number IS public
  advanceCompare(s);
  const pub2 = publicState(s);
  assert.equal(pub2.survivingClues.length, 2);
  assert.ok(JSON.stringify(pub2).includes('song-sot'));
  assert.ok(!JSON.stringify(pub2).includes('trung-nhau'));
  // Guesser private state: no card, no mystery word, no other clues.
  const gpriv = privateState(s, guesser(s));
  assert.equal(gpriv.cardWords, null);
  assert.equal(gpriv.mysteryWord, null);
  assert.equal(gpriv.allClues, null);
  // A writer's private state has the card + mystery word + all clues.
  const wpriv = privateState(s, ws[2]);
  assert.deepEqual(wpriv.cardWords, s.currentCard);
  assert.equal(wpriv.mysteryWord, mystery);
  assert.equal(wpriv.allClues.length, 4);
  assert.equal(wpriv.allClues.filter(c => c.cancelled).length, 2);
  assert.deepEqual(wpriv.myClues, [{ text: 'song-sot', slot: 0 }]);
});

t('leak: guesser privateState is unchanged when the mystery word changes', () => {
  const mkAt = (idx) => {
    const s = start(mk(5));
    pickNumber(s, guesser(s), idx + 1);
    writeAllClues(s);
    return s;
  };
  const a = mkAt(0);
  const b = mkAt(3);
  // Same deck shape, different mystery word — the guesser must not be
  // able to tell. Compare only the guesser's own view.
  const pa = privateState(a, guesser(a));
  const pb = privateState(b, guesser(b));
  assert.deepEqual(pa, pb);
  assert.equal(pa.mysteryWord, null);
});

t('public rounds hide the mystery word of lost rounds until results', () => {
  const s = start(mk(5));
  pickAndWrite(s, 1);
  pass(s, guesser(s));
  const pub = publicState(s);
  assert.equal(pub.rounds[0].mysteryWord, null);
  assert.equal(pub.rounds[0].outcome, 'pass');
  // Win a round: its mystery word is public (won cards lie face-up).
  pickAndWrite(s, 1);
  guess(s, guesser(s), mysteryOf(s));
  const pub2 = publicState(s);
  assert.equal(pub2.rounds[1].mysteryWord, s.rounds[1].mysteryWord);
  assert.equal(pub2.wonCards.length, 1);
});

t('autoStep pick: a forgotten number pick picks a random number', () => {
  const s = start(mk(5));
  autoStep(s, () => 0.99); // -> number 5
  assert.equal(s.stage, 'clue');
  assert.equal(s.mysteryIndex, 4);
});

t('autoStep clue: no clues at all loses the card like all-cancelled', () => {
  const s = start(mk(5));
  pickNumber(s, guesser(s), 1);
  autoStep(s);
  assert.equal(s.rounds[0].outcome, 'allCancelled');
  assert.equal(s.lostCount, 1);
  assert.equal(s.stage, 'pick');
});

t('autoStep clue: partial clues still compare', () => {
  const s = start(mk(5));
  pickNumber(s, guesser(s), 1);
  submitClue(s, writersOf(s)[0], 'chi-mot', 0);
  autoStep(s);
  assert.equal(s.stage, 'compare');
  assert.equal(s.clues.length, 1);
  advanceCompare(s);
  assert.equal(s.stage, 'guess');
});

t('autoStep compare advances, autoStep guess passes', () => {
  const s = start(mk(5));
  pickAndWrite(s, 1);
  // Back to compare: rebuild a round in compare stage.
  const s2 = start(mk(5));
  pickNumber(s2, guesser(s2), 1);
  writeAllClues(s2);
  assert.equal(s2.stage, 'compare');
  autoStep(s2);
  assert.equal(s2.stage, 'guess');
  autoStep(s2);
  assert.equal(s2.rounds[0].outcome, 'pass');
});

t('abandonRound: a guesser who leaves loses the round like a pass', () => {
  const s = start(mk(5));
  pickNumber(s, guesser(s), 1);
  abandonRound(s);
  assert.equal(s.rounds[0].outcome, 'pass');
  assert.equal(s.lostCount, 1);
  assert.equal(s.stage, 'pick');
  assert.equal(s.guesserId, 'p1');
});

t('game ends when the deck is empty; rating set at results', () => {
  const s = start(mk(5));
  while (s.phase === 'playing') {
    pickAndWrite(s, 1);
    guess(s, guesser(s), mysteryOf(s));
  }
  assert.equal(s.phase, 'results');
  assert.equal(s.won.length, 13);
  assert.equal(publicState(s).rating, 'perfect');
  assert.equal(s.rounds.length, 13);
});

t('simulated games always terminate (random play, 50 games)', () => {
  let seed = 777;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 50; g++) {
    const s = start(mk(3 + (g % 5), { wordLang: g % 2 === 0 ? 'vi' : 'en' }), rng);
    let steps = 0;
    while (s.phase === 'playing' && steps < 500) {
      steps++;
      if (s.stage === 'pick') pickNumber(s, guesser(s), 1 + Math.floor(rng() * 5));
      else if (s.stage === 'clue') {
        for (const w of writersOf(s)) {
          for (let slot = 0; slot < slots(s); slot++) {
            // Unique safe clues; sometimes duplicate on purpose.
            const txt = rng() < 0.2 ? 'giong-nhau' : `goi-${w.id}-${slot}-${steps}`;
            submitClue(s, w, txt, slot);
          }
        }
        if (s.stage === 'clue') autoStep(s); // writer disconnected path
      } else if (s.stage === 'compare') advanceCompare(s);
      else if (s.stage === 'guess') {
        const r = rng();
        if (r < 0.5) guess(s, guesser(s), mysteryOf(s));
        else if (r < 0.8) guess(s, guesser(s), 'sai-be-bet');
        else pass(s, guesser(s));
      }
    }
    assert.equal(s.phase, 'results', `game ${g} did not terminate`);
    assert.equal(s.won.length + s.lostCount, 13, 'every card accounted for');
    assert.ok(steps < 500, 'too many steps');
  }
});

console.log(`\n${n} tests`);
