// Codenames engine unit tests.
// Run: esbuild games/codenames/logic.ts, then node this file.
import { strict as assert } from 'node:assert';
import {
  createGame, startGame, giveClue, guess, endGuessing, togglePin,
  switchTeam, setSpymaster, shuffleTeams, startError, autoStep,
  publicState, privateState, clueError, drawBoard, makeKey, remaining,
  wordsConflict, stripDiacritics, spymasterSilenced,
  WORDS_VI, WORDS_EN,
  MIN_PLAYERS, MAX_PLAYERS, BOARD_SIZE,
} from '../games/codenames/logic.mjs';

let n = 0;
const t = (name, fn) => { n++; try { fn(); console.log('PASS', name); } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
// Deterministic rng: shuffle is stable, starting team = 0 (rng < 0.5).
const rng0 = () => 0;
const mkPlayer = (id, team, spy = false) => ({ id, name: id, isHost: id === 'p0', connected: true, team, isSpymaster: spy });
const mk = (count = 4, config) => {
  const s = createGame('ABCDE');
  if (config) s.config = { ...s.config, ...config };
  for (let i = 0; i < count; i++) {
    // Teams alternate 0/1; first seat of each team is its Spymaster.
    const team = (i % 2);
    s.players.push(mkPlayer('p' + i, team, i === 0 || i === 1));
  }
  return s;
};
const start = (s, rng = rng0) => { startGame(s, rng); return s; };
const spyOf = (s, team) => s.players.find(p => p.team === team && p.isSpymaster);
const opsOf = (s, team) => s.players.filter(p => p.team === team && !p.isSpymaster);
const idxOfKind = (s, kind, skip = new Set()) => {
  for (let i = 0; i < BOARD_SIZE; i++) if (s.key[i] === kind && !s.revealed[i] && !skip.has(i)) return i;
  return -1;
};
const teamKind = (t) => (t === 0 ? 'red' : 'blue');

// ---- word banks ----
t('word banks: 400 words each, no exact duplicates', () => {
  assert.equal(WORDS_VI.length, 400);
  assert.equal(WORDS_EN.length, 400);
  assert.equal(new Set(WORDS_VI).size, 400);
  assert.equal(new Set(WORDS_EN).size, 400);
});

t('drawBoard: 25 words, no syllable-conflicting pair on one board', () => {
  let seed = 12345;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 200; g++) {
    const board = drawBoard(rng, g % 2 === 0 ? 'vi' : 'en');
    assert.equal(board.length, 25);
    assert.equal(new Set(board).size, 25);
    for (let i = 0; i < 25; i++) for (let j = i + 1; j < 25; j++) {
      assert.ok(!wordsConflict(board[i], board[j]), `${board[i]} vs ${board[j]}`);
    }
  }
});

t('makeKey: always 9/8/7/1, starting team has 9', () => {
  let seed = 999;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 100; g++) {
    const { key, startingTeam } = makeKey(rng);
    const count = (k) => key.filter(x => x === k).length;
    assert.equal(count(startingTeam === 0 ? 'red' : 'blue'), 9);
    assert.equal(count(startingTeam === 0 ? 'blue' : 'red'), 8);
    assert.equal(count('bystander'), 7);
    assert.equal(count('assassin'), 1);
  }
});

// ---- lobby / start guards ----
t('startError: needs 4 players, 2 per team, a Spymaster each', () => {
  const s = mk(3);
  assert.equal(startError(s), 'needPlayers');
  const s2 = mk(4);
  s2.players[3].team = 0; // 3 red, 1 blue
  assert.equal(startError(s2), 'needTeams');
  const s3 = mk(4);
  s3.players.forEach(p => { p.isSpymaster = false; });
  assert.equal(startError(s3), 'needSpymaster');
  assert.equal(startError(mk(4)), null);
  assert.equal(startError(mk(10)), null);
});

t('switchTeam keeps one Spymaster per team', () => {
  const s = mk(4);
  const p0 = s.players[0]; // red spymaster
  assert.ok(switchTeam(s, p0));
  assert.equal(p0.team, 1);
  assert.equal(p0.isSpymaster, false); // blue already has one
  const redSpy = spyOf(s, 0);
  assert.ok(redSpy && redSpy.id === 'p2');
  // Switch the blue spymaster over: red keeps its spymaster, blue promotes.
  const p1 = s.players[1];
  assert.ok(switchTeam(s, p1));
  assert.equal(spyOf(s, 1).id, 'p0');
  assert.equal(spyOf(s, 0).id, 'p2');
});

t('setSpymaster transfers the crown within the team', () => {
  const s = mk(4);
  const p2 = s.players[2]; // red operative
  assert.ok(setSpymaster(s, p2));
  assert.ok(p2.isSpymaster);
  assert.ok(!s.players[0].isSpymaster);
  assert.ok(spyOf(s, 1)); // blue untouched
});

t('shuffleTeams balances 2/2 and keeps one Spymaster each', () => {
  const s = mk(4);
  assert.ok(shuffleTeams(s, rng0));
  assert.equal(teamMembersCount(s, 0), 2);
  assert.equal(teamMembersCount(s, 1), 2);
  assert.ok(spyOf(s, 0) && spyOf(s, 1));
  function teamMembersCount(st, team) { return st.players.filter(p => p.team === team).length; }
});

t('startGame: 25 words, key 9/8/7/1, active team is the starting team', () => {
  const s = start(mk(6));
  assert.equal(s.phase, 'playing');
  assert.equal(s.stage, 'clue');
  assert.equal(s.words.length, 25);
  assert.equal(s.key.length, 25);
  assert.equal(s.activeTeam, s.startingTeam);
  assert.equal(remaining(s, s.startingTeam), 9);
  assert.equal(remaining(s, (1 - s.startingTeam)), 8);
});

// ---- clue legality ----
t('clueError: empty / too long / board word (accented match)', () => {
  const s = start(mk(4));
  assert.equal(clueError(s, ''), 'empty');
  assert.equal(clueError(s, '   '), 'empty');
  assert.equal(clueError(s, 'x'.repeat(31)), 'tooLong');
  const w = s.words[0];
  assert.equal(clueError(s, w), 'boardWord');
  // A syllable of a compound board word is blocked too.
  const compound = s.words.find(x => x.includes(' '));
  if (compound) {
    const first = compound.split(' ')[0];
    assert.equal(clueError(s, first), 'boardWord');
    assert.equal(clueError(s, compound + ' biển'), 'boardWord');
  }
  // A revealed word is fair game again.
  s.revealed[0] = true;
  assert.equal(clueError(s, w), null);
});

t('clueError: accent-aware — "chợ" is legal with "chó" on the board', () => {
  const s = start(mk(4));
  // Force a board containing "chó" (or a known pair) regardless of draw.
  s.words = ['chó', 'bàn', 'cầu', 'sao', 'lá', 'đá', 'mưa', 'nắng', 'biển', 'rừng',
    'núi', 'sông', 'gà', 'chim', 'hoa', 'trái', 'cây', 'nhà', 'xe', 'đường',
    'sách', 'trường', 'bệnh', 'viện', 'thầy'];
  s.revealed = Array(BOARD_SIZE).fill(false);
  assert.equal(clueError(s, 'chợ'), null); // different word, different tone
  assert.equal(clueError(s, 'chó'), 'boardWord');
  assert.equal(clueError(s, 'cho'), 'boardWord'); // undiacriticed input: stripped match
  assert.equal(clueError(s, 'chơ'), null); // ơ is a chosen diacritic: a different word
  assert.equal(clueError(s, 'cua'), null); // "cua" is not on this board
  s.words[13] = 'cửa';
  assert.equal(clueError(s, 'cua'), 'boardWord'); // undiacriticed "cua" ~ "cửa" (ơ/ư hole)
  assert.equal(clueError(s, 'cửa'), 'boardWord');
  assert.equal(clueError(s, 'cá sấu'), null); // "cá sấu" is not on this board
  s.words[12] = 'cá sấu';
  assert.equal(clueError(s, 'cá'), 'boardWord'); // part of a compound on the board
  assert.equal(clueError(s, 'cá sấu'), 'boardWord');
  assert.equal(clueError(s, 'sấu'), 'boardWord');
});

t('clueError: EN form matching — "ice" blocked by "ice cream"', () => {
  const s = start(mk(4, { wordLang: 'en' }));
  s.words = ['ice cream', 'dog', 'cat', 'horse', 'cow', 'pig', 'chicken', 'duck', 'fish', 'bird',
    'elephant', 'tiger', 'lion', 'bear', 'rabbit', 'mouse', 'snake', 'frog', 'bee', 'butterfly',
    'ant', 'spider', 'crab', 'shrimp', 'squid'];
  s.revealed = Array(BOARD_SIZE).fill(false);
  assert.equal(clueError(s, 'ice'), 'boardWord');
  assert.equal(clueError(s, 'cream'), 'boardWord');
  assert.equal(clueError(s, 'ice cream'), 'boardWord');
  assert.equal(clueError(s, 'frozen'), null);
});

// ---- guessing flow ----
const playClue = (s, word = 'mẹo', number = 2) => {
  const spy = spyOf(s, s.activeTeam);
  assert.ok(giveClue(s, spy, word, number), 'clue accepted');
  return spy;
};

t('giveClue: only the active Spymaster, opens guessing with number+1', () => {
  const s = start(mk(4));
  const spy = spyOf(s, s.activeTeam);
  const op = opsOf(s, s.activeTeam)[0];
  assert.ok(!giveClue(s, op, 'mẹo', 2));
  assert.ok(!giveClue(s, spyOf(s, (1 - s.activeTeam)), 'mẹo', 2));
  assert.ok(giveClue(s, spy, 'mẹo', 2));
  assert.equal(s.stage, 'guess');
  assert.equal(s.guessesLeft, 3);
  assert.equal(s.guessesMade, 0);
  assert.ok(!giveClue(s, spy, 'khác', 1)); // no second clue this turn
});

t('giveClue: 0 and ∞ are unlimited; number bounds enforced', () => {
  const s = start(mk(4));
  const spy = spyOf(s, s.activeTeam);
  assert.ok(!giveClue(s, spy, 'mẹo', 10));
  assert.ok(!giveClue(s, spy, 'mẹo', -1));
  assert.ok(giveClue(s, spy, 'mẹo', 0));
  assert.equal(s.guessesLeft, null);
  const s2 = start(mk(4));
  const spy2 = spyOf(s2, s2.activeTeam);
  assert.ok(giveClue(s2, spy2, 'mẹo', null));
  assert.equal(s2.guessesLeft, null);
});

t('guess: correct own word continues; hitting number+1 ends the turn', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 1); // 2 guesses max
  const op = opsOf(s, s.activeTeam)[0];
  const firstTeam = s.activeTeam;
  const i1 = idxOfKind(s, teamKind(firstTeam));
  assert.equal(guess(s, op, i1), teamKind(firstTeam));
  assert.equal(s.stage, 'guess');
  assert.equal(s.guessesLeft, 1);
  const i2 = idxOfKind(s, teamKind(firstTeam));
  assert.equal(guess(s, op, i2), teamKind(firstTeam));
  assert.equal(s.activeTeam, (1 - firstTeam)); // turn passed at the cap
  assert.equal(s.stage, 'clue');
});

t('guess: bystander ends the turn at once', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 3);
  const op = opsOf(s, s.activeTeam)[0];
  const firstTeam = s.activeTeam;
  const i = idxOfKind(s, 'bystander');
  assert.equal(guess(s, op, i), 'bystander');
  assert.equal(s.activeTeam, (1 - firstTeam));
});

t('guess: opponent word ends the turn — and can win them the game', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 3);
  const op = opsOf(s, s.activeTeam)[0];
  const firstTeam = s.activeTeam;
  // Reveal all but one of the opponent's words first.
  const foeKind = teamKind(1 - firstTeam);
  let left = idxOfKind(s, foeKind);
  while (remaining(s, (1 - firstTeam)) > 1) {
    s.revealed[left] = true;
    left = idxOfKind(s, foeKind);
  }
  assert.equal(guess(s, op, left), foeKind);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, (1 - firstTeam));
});

t('guess: assassin loses immediately', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 2);
  const op = opsOf(s, s.activeTeam)[0];
  const firstTeam = s.activeTeam;
  const i = idxOfKind(s, 'assassin');
  assert.equal(guess(s, op, i), 'assassin');
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, (1 - firstTeam));
  assert.ok(s.assassinHit);
});

t('guess: only Operatives of the active team, unrevealed cards only', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 2);
  const spy = spyOf(s, s.activeTeam);
  const otherOp = opsOf(s, (1 - s.activeTeam))[0];
  const i = idxOfKind(s, teamKind(s.activeTeam));
  assert.equal(guess(s, spy, i), null); // Spymaster cannot guess
  assert.equal(guess(s, otherOp, i), null); // other team cannot guess
  const op = opsOf(s, s.activeTeam)[0];
  assert.equal(guess(s, op, i), teamKind(s.activeTeam));
  assert.equal(guess(s, op, i), null); // already revealed
  assert.equal(guess(s, op, 99), null);
});

t('win: team with no words left wins (own guesses)', () => {
  const s = start(mk(4));
  const team = s.activeTeam;
  // Reveal all but one own word, then guess the last one.
  let left = idxOfKind(s, teamKind(team));
  while (remaining(s, team) > 1) {
    s.revealed[left] = true;
    left = idxOfKind(s, teamKind(team));
  }
  playClue(s, 'mẹo', 1);
  const op = opsOf(s, team)[0];
  assert.equal(guess(s, op, left), teamKind(team));
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, team);
});

t('endGuessing: needs at least one guess first', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 2);
  const op = opsOf(s, s.activeTeam)[0];
  const firstTeam = s.activeTeam;
  assert.ok(!endGuessing(s, op)); // 0 guesses: must guess once
  const i = idxOfKind(s, teamKind(firstTeam));
  guess(s, op, i);
  assert.ok(endGuessing(s, op));
  assert.equal(s.activeTeam, (1 - firstTeam));
});

t('endGuessing with 0/∞ clue still needs one guess', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 0);
  const op = opsOf(s, s.activeTeam)[0];
  assert.ok(!endGuessing(s, op));
  const i = idxOfKind(s, 'bystander');
  guess(s, op, i); // bystander ends the turn anyway
  assert.equal(s.stage, 'clue');
});

t('togglePin: own team, guess stage, unrevealed only', () => {
  const s = start(mk(4));
  const op = opsOf(s, s.activeTeam)[0];
  const i = idxOfKind(s, teamKind(s.activeTeam));
  assert.ok(!togglePin(s, op, i)); // clue stage: no pins yet
  playClue(s, 'mẹo', 2);
  assert.ok(togglePin(s, op, i));
  assert.deepEqual(s.pins[s.activeTeam], [i]);
  assert.ok(togglePin(s, op, i));
  assert.deepEqual(s.pins[s.activeTeam], []);
  const spy = spyOf(s, s.activeTeam);
  assert.ok(!togglePin(s, spy, i)); // Spymaster never pins
  guess(s, op, i);
  assert.ok(!togglePin(s, op, i)); // revealed: no pin
});

t('autoStep: forgotten clue passes the turn; forgotten guess ends it', () => {
  const s = start(mk(4));
  const firstTeam = s.activeTeam;
  autoStep(s);
  assert.equal(s.activeTeam, (1 - firstTeam));
  assert.equal(s.stage, 'clue');
  playClue(s, 'mẹo', 2);
  autoStep(s);
  assert.equal(s.activeTeam, firstTeam);
  assert.equal(s.stage, 'clue');
});

t('autoStep: a team with no connected Operative cannot hold the turn', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 2);
  for (const op of opsOf(s, s.activeTeam)) op.connected = false;
  const firstTeam = s.activeTeam;
  autoStep(s);
  assert.equal(s.activeTeam, (1 - firstTeam));
});

t('rounds recap records each turn with its guesses', () => {
  const s = start(mk(4));
  playClue(s, 'mẹo', 1);
  const op = opsOf(s, s.activeTeam)[0];
  const i = idxOfKind(s, teamKind(s.activeTeam));
  guess(s, op, i);
  endGuessing(s, op);
  assert.equal(s.rounds.length, 1);
  assert.equal(s.rounds[0].clueWord, 'mẹo');
  assert.equal(s.rounds[0].clueNumber, 1);
  assert.equal(s.rounds[0].guessed.length, 1);
  assert.equal(s.rounds[0].guessed[0].word, s.words[i]);
});

// ---- secrecy ----
t('secrecy: publicState never carries the key while playing; Operative privateState has none', () => {
  const s = start(mk(6));
  const pub = publicState(s);
  assert.equal(pub.key, null);
  assert.ok(pub.revealedKinds.every(k => k === null));
  assert.equal(JSON.stringify(pub).includes('"assassin"'), false);
  const op = opsOf(s, 0)[0];
  assert.equal(privateState(s, op).key, null);
  const spy = spyOf(s, 0);
  const priv = privateState(s, spy);
  assert.equal(priv.key.length, 25);
  assert.equal(priv.key.filter(k => k === 'red').length, s.startingTeam === 0 ? 9 : 8);
});

t('secrecy: revealed cells show their colour publicly; full key only at results', () => {
  const s = start(mk(6));
  playClue(s, 'mẹo', 2);
  const op = opsOf(s, s.activeTeam)[0];
  const i = idxOfKind(s, teamKind(s.activeTeam));
  guess(s, op, i);
  const pub = publicState(s);
  assert.equal(pub.key, null);
  assert.equal(pub.revealedKinds[i], teamKind(s.activeTeam));
  assert.ok(pub.revealedKinds.filter((k, j) => j !== i).every(k => k === null));
  // Finish the game: the full key becomes public for the review screen.
  s.phase = 'results';
  assert.deepEqual(publicState(s).key, s.key);
});

t('secrecy: permuting the key of unrevealed cells leaves Operative publicState unchanged', () => {
  const s = start(mk(6));
  const before = JSON.stringify(publicState(s));
  const spy = spyOf(s, 0);
  const privBefore = [...privateState(s, spy).key];
  // Swap the key kinds of two unrevealed cells of DIFFERENT kinds.
  const a = s.key.findIndex(k => k === 'red');
  const b = s.key.findIndex(k => k === 'blue');
  assert.ok(a >= 0 && b >= 0 && !s.revealed[a] && !s.revealed[b]);
  const tmp = s.key[a]; s.key[a] = s.key[b]; s.key[b] = tmp;
  assert.equal(JSON.stringify(publicState(s)), before);
  // …but the Spymaster's privateState does change.
  assert.notDeepEqual(privateState(s, spy).key, privBefore);
});

t('spymasterSilenced: only the active Spymaster, only while guessing', () => {
  const s = start(mk(4));
  const spy = spyOf(s, s.activeTeam);
  const otherSpy = spyOf(s, (1 - s.activeTeam));
  assert.ok(!spymasterSilenced(s, spy.id)); // clue stage: free to talk
  playClue(s, 'mẹo', 2);
  assert.ok(spymasterSilenced(s, spy.id));
  assert.ok(!spymasterSilenced(s, otherSpy.id));
  const op = opsOf(s, s.activeTeam)[0];
  assert.ok(!spymasterSilenced(s, op.id));
});

// ---- full simulated games ----
t('full game: simulated 4-player game always terminates with a winner', () => {
  let seed = 4242;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let g = 0; g < 50; g++) {
    const s = start(mk(4), rng);
    let turns = 0;
    while (s.phase === 'playing' && turns < 60) {
      turns++;
      const spy = spyOf(s, s.activeTeam);
      giveClue(s, spy, 'mẹo', 2);
      if (s.phase !== 'playing') break;
      // Guess random unrevealed cells until the turn ends.
      const ops = opsOf(s, s.activeTeam);
      while (s.phase === 'playing' && s.stage === 'guess') {
        const unrev = [];
        for (let i = 0; i < BOARD_SIZE; i++) if (!s.revealed[i]) unrev.push(i);
        if (!unrev.length) break;
        guess(s, ops[0], unrev[Math.floor(rng() * unrev.length)]);
      }
    }
    assert.equal(s.phase, 'results', `game ${g} did not finish`);
    assert.ok(s.winner === 0 || s.winner === 1);
    assert.ok(turns < 60);
  }
});

t('stripDiacritics: đ → d, ơ → o, ư → u, tones stripped', () => {
  assert.equal(stripDiacritics('Đường'), 'duong');
  assert.equal(stripDiacritics('chợ'), 'cho');
  assert.equal(stripDiacritics('cá sấu'), 'ca sau');
  assert.equal(stripDiacritics('cửa'), 'cua');
  assert.equal(stripDiacritics('bướm'), 'buom');
});

console.log(`\n${n} tests run`);
