// Bot brains for Dixit — pure decisions, no timers or transport. The
// host engine (client/src/games/dixit/hostEngine.ts) calls these when a
// bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only the
// public record — the clue, the face-up table cards, scores, hand
// counts — plus its own hand. It "sees" a picture through its tags
// (games/dixit/cards.ts): the tags of a face-up table card are public
// information, exactly what a human sees when they look at the card.
// It never reads another player's hand, the storyteller's card before
// the reveal, who owns a table card before the reveal, or anyone's
// vote before the reveal.
//
// A bot clue is one tag of the card it picked — a real word a human
// could also have said. A bot submit/vote picks the card whose tags
// best match the clue words (diacritic-insensitive, shared matcher in
// logic.ts); with no match it degrades to a uniform random pick.
import {
  GameState, Player, submitCountFor, tagMatchScore, bestByScore,
} from './logic';
import { CARD_BY_ID } from './cards';

export interface BotClue { cardId: string; text: string }

/** Storyteller: pick a random card from hand and clue it with one of
 *  its own tags, in the table's UI language. */
export function botClue(s: GameState, bot: Player, lang: 'vi' | 'en', rng: () => number = Math.random): BotClue | null {
  if (bot.hand.length === 0) return null;
  const card = bot.hand[Math.floor(rng() * bot.hand.length)];
  const cardDef = CARD_BY_ID[card.id];
  const tags = cardDef ? (lang === 'vi' ? cardDef.tagsVi : cardDef.tagsEn) : [];
  const text = tags.length ? tags[Math.floor(rng() * tags.length)] : '…';
  return { cardId: card.id, text };
}

export interface BotSubmit { cardIds: string[] }

/** Submit: the card(s) whose tags best match the clue; ties uniform
 *  random; no match at all degrades to a uniform random pick. */
export function botSubmit(s: GameState, bot: Player, clue: string, lang: 'vi' | 'en', rng: () => number = Math.random): BotSubmit | null {
  const want = submitCountFor(s.players.length);
  if (bot.hand.length < want) return null;
  const pool = [...bot.hand];
  const ids: string[] = [];
  for (let k = 0; k < want && pool.length; k++) {
    const best = bestByScore(pool, c => tagMatchScore(c.id, clue, lang), rng);
    if (!best) break;
    ids.push(best.id);
    pool.splice(pool.indexOf(best), 1);
  }
  return ids.length === want ? { cardIds: ids } : null;
}

export interface BotVote { slot: number }

/** Vote: the table slot whose picture best matches the clue, never
 *  the bot's own card; ties uniform random. */
export function botVote(s: GameState, bot: Player, clue: string, lang: 'vi' | 'en', rng: () => number = Math.random): BotVote | null {
  const candidates = s.table.filter(t => t.ownerId !== bot.id);
  if (!candidates.length) return null;
  const best = bestByScore(candidates, t => tagMatchScore(t.cardId, clue, lang), rng);
  return best ? { slot: best.slot } : null;
}

/** Every bot that owes an action right now (used by the host engine's
 *  drive step and by the bot probe). */
export function botsOwingAction(s: GameState): Player[] {
  return s.players.filter(p => p.isBot && p.connected);
}
