// Bot brains for Sushi Go! — pure decisions, no timers or transport.
// The host engine (client/src/games/sushi-go/hostEngine.ts) calls these
// when a bot owes a pick, then runs the result through the same
// validated pickCards a human's tap goes through.
//
// A bot drafts like a decent human: it values each card by what it adds
// to its own tableau (set progress, wasabi dips, the maki race, the
// pudding endgame), with a small denial bonus for cards that would
// complete the next player's set. It only uses information a player
// actually has: its own hand plus every public tableau.

import {
  GameState, Player, Card, Pick, isNigiri, nigiriValue, makiIcons,
  unusedWasabi, hasChopsticks, scoreTableau, passDirection,
} from './logic';

const DUMPLING_POINTS = [0, 1, 3, 6, 10, 15];
const countKind = (p: Player, kind: Card['kind']) => p.tableau.filter(c => c.kind === kind).length;
const myMaki = (p: Player) => p.tableau.reduce((a, c) => a + makiIcons(c.kind), 0);

/** The player who receives the hand this bot passes on. */
function nextPlayer(s: GameState, bot: Player): Player | null {
  const idx = s.players.findIndex(p => p.id === bot.id);
  if (idx < 0) return null;
  const n = s.players.length;
  return passDirection(s) === 'left'
    ? s.players[(idx - 1 + n) % n]
    : s.players[(idx + 1) % n];
}

/** What one card is worth to this bot right now. */
export function cardValue(s: GameState, bot: Player, card: Card): number {
  const handLeft = bot.hand.length;
  switch (card.kind) {
    case 'tempura': {
      const have = countKind(bot, 'tempura');
      if (have % 2 === 1) return 5; // completes a pair
      return handLeft >= 4 ? 2.1 : 0.9; // half a pair, discounted
    }
    case 'sashimi': {
      const have = countKind(bot, 'sashimi') % 3;
      if (have === 2) return 10; // completes the set
      if (have === 1) return handLeft >= 4 ? 3.4 : 1.4;
      return handLeft >= 5 ? 1.7 : 0.7;
    }
    case 'dumpling': {
      const have = Math.min(countKind(bot, 'dumpling'), 5);
      return DUMPLING_POINTS[Math.min(have + 1, 5)] - DUMPLING_POINTS[have];
    }
    case 'salmon': case 'squid': case 'egg': {
      const v = nigiriValue(card.kind);
      return unusedWasabi(bot) > 0 ? v * 3 : v;
    }
    case 'wasabi': {
      // Worth the nigiri it will probably triple; fades as hands shrink.
      if (handLeft <= 2) return 0.4;
      return 1.2 + Math.min(2.2, handLeft * 0.22);
    }
    case 'chopsticks':
      return handLeft >= 5 ? 2.0 : 0.8;
    case 'pudding': {
      const counts = s.players.map(p => p.puddings.length);
      const min = Math.min(...counts);
      let v = 1.0 + s.round * 0.35;
      if (bot.puddings.length === min && s.players.length > 2) v += 1.6; // dodge the −6
      if (bot.puddings.length >= Math.max(...counts)) v += 0.5; // press the lead
      return v;
    }
    case 'maki1': case 'maki2': case 'maki3': {
      const icons = makiIcons(card.kind);
      const mine = myMaki(bot);
      const best = Math.max(0, ...s.players.filter(p => p.id !== bot.id).map(myMaki));
      let v = icons * 1.05;
      if (mine <= best && mine + icons > best) v += 2.0; // takes the lead (6 pts)
      else if (mine + icons === best && best > 0) v += 0.8; // ties the lead
      return v;
    }
  }
}

/** Denial: a card that completes the next player's set is worth a
 *  little extra to keep out of their hand. */
function denialValue(s: GameState, bot: Player, card: Card): number {
  const next = nextPlayer(s, bot);
  if (!next) return 0;
  if (card.kind === 'sashimi' && countKind(next, 'sashimi') % 3 === 2) return 1.4;
  if (card.kind === 'tempura' && countKind(next, 'tempura') % 2 === 1) return 0.9;
  if (isNigiri(card.kind) && unusedWasabi(next) > 0) return nigiriValue(card.kind) * 0.5;
  if (makiIcons(card.kind) >= 2 && myMaki(next) >= myMaki(bot)) return 0.6;
  return 0;
}

/** The bot's pick for this turn: the best card, or two cards through
 *  chopsticks when the second card is clearly worth spending them on. */
export function botPick(s: GameState, bot: Player, rng: () => number = Math.random): Pick {
  const ranked = [...bot.hand]
    .map(c => ({ c, v: cardValue(s, bot, c) + denialValue(s, bot, c) + rng() * 0.3 }))
    .sort((a, b) => b.v - a.v);
  const best = ranked[0];
  if (!best) return { cardIds: [], useChopsticks: false };
  if (hasChopsticks(bot) && bot.hand.length >= 4 && ranked[1] && ranked[1].v >= 2.4) {
    return { cardIds: [best.c.id, ranked[1].c.id], useChopsticks: true };
  }
  return { cardIds: [best.c.id], useChopsticks: false };
}

/** Sanity anchor for tests: the bot's own tableau score if it took
 *  `card` (maki excluded — it needs the whole table). */
export function tableauGain(bot: Player, card: Card): number {
  const before = scoreTableau(bot);
  const sim: Player = {
    ...bot,
    tableau: [...bot.tableau, card],
    dipped: isNigiri(card.kind) && unusedWasabi(bot) > 0 ? [...bot.dipped, card.id] : bot.dipped,
  };
  const after = scoreTableau(sim);
  return (after.tempura + after.sashimi + after.dumpling + after.nigiri)
    - (before.tempura + before.sashimi + before.dumpling + before.nigiri);
}
