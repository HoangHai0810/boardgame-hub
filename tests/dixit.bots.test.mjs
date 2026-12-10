// Dixit bot tests.
// Run: ./client/node_modules/.bin/esbuild games/dixit/logic.ts --bundle --format=esm --outfile=games/dixit/logic.mjs
//      ./client/node_modules/.bin/esbuild games/dixit/bots.ts --bundle --format=esm --outfile=games/dixit/bots.mjs
//      ./client/node_modules/.bin/esbuild games/dixit/cards.ts --bundle --format=esm --outfile=games/dixit/cards.mjs
//      node tests/dixit.bots.test.mjs   (delete the .mjs files afterwards)
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, clue, submit, vote, continueRound,
  pendingSubmitters, pendingVoters, submitCountFor,
} from '../games/dixit/logic.mjs';
import { CARD_BY_ID } from '../games/dixit/cards.mjs';
import { botClue, botSubmit, botVote } from '../games/dixit/bots.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const rng0 = () => 0;
const mkPlayer = (id) => ({ id, name: id, isHost: id === 'p0', connected: true, hand: [], score: 0 });
const mk = (count = 4) => {
  const s = createGame('ABCDE');
  for (let i = 0; i < count; i++) s.players.push(mkPlayer('p' + i));
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const storyteller = (s) => s.players.find(p => p.id === s.storytellerId);
const others = (s) => s.players.filter(p => p.id !== s.storytellerId);
const setHand = (s, id, cardIds) => {
  const p = s.players.find(x => x.id === id);
  p.hand = cardIds.map(cid => ({ id: cid }));
};
/** Put the game in the submit stage with a known clue and known hands. */
const toSubmit = (s, clueText = 'cá voi') => {
  const st = storyteller(s);
  assert.ok(clue(s, st, st.hand[0].id, clueText));
  return st;
};
/** Put the game in the vote stage. */
const toVote = (s, clueText = 'cá voi') => {
  toSubmit(s, clueText);
  for (const p of others(s)) {
    const want = submitCountFor(s.players.length);
    submit(s, p, p.hand.slice(0, want).map(c => c.id));
  }
  return s;
};

// ---- botClue ----
t('botClue: picks a card from its hand and clues it with one of its tags', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const c = botClue(s, st, 'vi', rng0);
  assert.ok(c);
  assert.ok(st.hand.some(x => x.id === c.cardId));
  const def = CARD_BY_ID[c.cardId];
  assert.ok(def.tagsVi.includes(c.text), `clue "${c.text}" is a VI tag of ${c.cardId}`);
  const ce = botClue(s, st, 'en', rng0);
  assert.ok(CARD_BY_ID[ce.cardId].tagsEn.includes(ce.text), 'EN clue is an EN tag');
});
t('botClue: empty hand returns null', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  st.hand = [];
  assert.equal(botClue(s, st, 'vi', rng0), null);
});

// ---- botSubmit ----
t('botSubmit: picks the hand card whose tags best match the clue', () => {
  const s = start(mk(4));
  toSubmit(s, 'cá voi');
  const bot = others(s)[0];
  // dixit-01 has the tag "cá voi"; dixit-32 has no whale tag.
  setHand(s, bot.id, ['dixit-32', 'dixit-01', 'dixit-10']);
  const sub = botSubmit(s, bot, 'cá voi', 'vi', rng0);
  assert.ok(sub);
  assert.deepEqual(sub.cardIds, ['dixit-01']);
});
t('botSubmit: no matching tag degrades to a valid card from hand', () => {
  const s = start(mk(4));
  toSubmit(s, 'xyzzy');
  const bot = others(s)[0];
  setHand(s, bot.id, ['dixit-32', 'dixit-01']);
  const sub = botSubmit(s, bot, 'xyzzy', 'vi', rng0);
  assert.ok(sub);
  assert.equal(sub.cardIds.length, 1);
  assert.ok(bot.hand.some(c => c.id === sub.cardIds[0]));
});
t('botSubmit 3p: submits 2 cards', () => {
  const s = start(mk(3));
  toSubmit(s, 'trăng');
  const bot = others(s)[0];
  const sub = botSubmit(s, bot, 'trăng', 'vi', rng0);
  assert.ok(sub);
  assert.equal(sub.cardIds.length, 2);
  assert.equal(new Set(sub.cardIds).size, 2);
});

// ---- botVote ----
t('botVote: picks the table card whose tags best match the clue', () => {
  const s = start(mk(4));
  toVote(s, 'cá voi');
  const bot = others(s)[0];
  // Force the table: the storyteller's card is dixit-01 (whale).
  const st = storyteller(s);
  // Rebuild the table deterministically: story card dixit-01 + decoys.
  s.table = [
    { slot: 1, cardId: 'dixit-01', ownerId: st.id },
    { slot: 2, cardId: 'dixit-32', ownerId: others(s)[0].id },
    { slot: 3, cardId: 'dixit-10', ownerId: others(s)[1].id },
    { slot: 4, cardId: 'dixit-40', ownerId: others(s)[2].id },
  ];
  const v = botVote(s, bot, 'cá voi', 'vi', rng0);
  assert.ok(v);
  assert.equal(v.slot, 1, 'votes the whale card');
});
t('botVote: never votes its own card, even when it matches best', () => {
  const s = start(mk(4));
  toVote(s, 'cá voi');
  const bot = others(s)[0];
  const st = storyteller(s);
  // Bot's own card is the whale (best match) — it must pick another slot.
  s.table = [
    { slot: 1, cardId: 'dixit-01', ownerId: bot.id },
    { slot: 2, cardId: 'dixit-32', ownerId: st.id },
    { slot: 3, cardId: 'dixit-10', ownerId: others(s)[1].id },
    { slot: 4, cardId: 'dixit-40', ownerId: others(s)[2].id },
  ];
  const v = botVote(s, bot, 'cá voi', 'vi', rng0);
  assert.ok(v);
  assert.notEqual(v.slot, 1, 'must not vote own card');
});

// ---- leak tests: bot decisions must not depend on hidden state ----
function cloneState(s) {
  return JSON.parse(JSON.stringify(s));
}
function restoreState(s, snap) {
  const keep = s.players;
  const data = JSON.parse(JSON.stringify(snap));
  for (const k of Object.keys(data)) s[k] = data[k];
  // Keep the same player object identities the test holds.
  void keep;
}
t('leak: botSubmit ignores opponents hands and the storyteller card', () => {
  const s = start(mk(4));
  toSubmit(s, 'cá voi');
  const bot = others(s)[0];
  setHand(s, bot.id, ['dixit-32', 'dixit-01', 'dixit-10']);
  const first = botSubmit(s, bot, 'cá voi', 'vi', rng0);
  const snap = cloneState(s);
  // Permute two opponents' hands and change the storyteller's card.
  const o1 = others(s)[1];
  const o2 = others(s)[2];
  [o1.hand, o2.hand] = [o2.hand, o1.hand];
  s.storytellerCardId = 'dixit-48';
  const second = botSubmit(s, bot, 'cá voi', 'vi', rng0);
  assert.deepEqual(second, first, 'submit decision unchanged by hidden-state permutation');
  restoreState(s, snap);
});
t('leak: botVote ignores who owns the other table cards and opponents hands', () => {
  const s = start(mk(4));
  toVote(s, 'cá voi');
  const bot = others(s)[0];
  const st = storyteller(s);
  s.table = [
    { slot: 1, cardId: 'dixit-01', ownerId: st.id },
    { slot: 2, cardId: 'dixit-32', ownerId: others(s)[1].id },
    { slot: 3, cardId: 'dixit-10', ownerId: others(s)[2].id },
    { slot: 4, cardId: 'dixit-40', ownerId: bot.id },
  ];
  const first = botVote(s, bot, 'cá voi', 'vi', rng0);
  assert.equal(first.slot, 1);
  // Swap the owners of two NON-bot table cards (the bot cannot tell
  // whose a face-up card is) and swap two opponents' hands.
  const t2 = s.table.find(x => x.slot === 2);
  const t3 = s.table.find(x => x.slot === 3);
  [t2.ownerId, t3.ownerId] = [t3.ownerId, t2.ownerId];
  const o1 = others(s)[1];
  const o2 = others(s)[2];
  [o1.hand, o2.hand] = [o2.hand, o1.hand];
  const second = botVote(s, bot, 'cá voi', 'vi', rng0);
  assert.deepEqual(second, first, 'vote decision unchanged by hidden-state permutation');
});
t('leak: botClue ignores opponents hands', () => {
  const s = start(mk(4));
  const st = storyteller(s);
  const first = botClue(s, st, 'vi', rng0);
  const o1 = others(s)[0];
  const o2 = others(s)[1];
  [o1.hand, o2.hand] = [o2.hand, o1.hand];
  const second = botClue(s, st, 'vi', rng0);
  assert.deepEqual(second, first);
});

// ---- full bot games ----
t('200 bot-only games finish with no rejected move', () => {
  let seed = 999;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let g = 0; g < 200; g++) {
    const s = mk(3 + (g % 6));
    startGame(s, rng);
    let steps = 0;
    while (s.phase !== 'results' && steps < 500) {
      if (s.stage === 'clue') {
        const b = storyteller(s);
        const c = botClue(s, b, 'vi', rng);
        assert.ok(c && clue(s, b, c.cardId, c.text), `game ${g}: bot clue accepted`);
      } else if (s.stage === 'submit') {
        for (const p of pendingSubmitters(s)) {
          const sub = botSubmit(s, p, s.clue ?? '', 'vi', rng);
          assert.ok(sub && submit(s, p, sub.cardIds), `game ${g}: bot submit accepted`);
        }
      } else if (s.stage === 'vote') {
        for (const p of pendingVoters(s)) {
          const v = botVote(s, p, s.clue ?? '', 'vi', rng);
          assert.ok(v && vote(s, p, v.slot), `game ${g}: bot vote accepted`);
        }
      } else if (s.stage === 'reveal') {
        assert.ok(continueRound(s, storyteller(s)), `game ${g}: continue accepted`);
      }
      steps++;
    }
    assert.equal(s.phase, 'results', `game ${g} finished`);
  }
});

console.log(`\n${n} tests`);
