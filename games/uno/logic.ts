// Uno — rules engine. One source of truth for the game's rules, used by
// the browser host (client/src/games/uno/hostEngine.ts). The dedicated
// Socket.IO server does NOT run this game yet (GAME_NOT_SUPPORTED);
// the public MQTT/PeerJS transports use the browser host engine.
//
// Classic Uno (108 cards): 2–10 players, 7 cards each. Match the top
// discard by color, number or symbol; Wild / Wild Draw 4 always playable.
// Skip skips the next player, Reverse flips the direction (in a 2-player
// game it acts as a Skip), Draw 2 makes the next player draw 2 and lose
// their turn, Wild Draw 4 makes the next player draw 4 and lose their
// turn — but the next player may CHALLENGE it: if the +4 player held a
// card of the color in play, THEY draw 4 instead and the challenger keeps
// their turn; if the challenge fails, the challenger draws 6.
//
// UNO: playing down to 1 card without calling UNO is a foul — any other
// player may catch them ("Bắt UNO!"), and if the next player acts first,
// the foul player draws 2 automatically. A forgotten turn draws a card
// (the platform's default for a forgotten action); a drawn card that is
// playable may be played at once, or kept with a pass.
//
// House rules (lobby toggles, UnoConfig — defaults in DEFAULT_CONFIG):
// stacking +2/+4 (on: a +2/+4 may answer a +2/+4, the draw accumulates),
// must-call-UNO (on: the bell / catch penalty), draw-until-playable
// (off: draw 1 and pass).
export type Color = 'red' | 'yellow' | 'green' | 'blue';
export type Kind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';
export type Phase = 'lobby' | 'playing' | 'results';

/** House rules, set in the lobby (host only) — see the design's
 *  "Luật chơi" panel. Defaults match the design board. */
export interface UnoConfig {
  /** +2/+4 can be answered with a +2/+4, accumulating the draw. */
  stacking: boolean;
  /** The bell / catch-UNO penalty is in play. */
  mustCallUno: boolean;
  /** Keep drawing until a playable card appears (instead of draw 1 and pass). */
  drawUntilPlayable: boolean;
}
export const DEFAULT_CONFIG: UnoConfig = { stacking: true, mustCallUno: true, drawUntilPlayable: false };

export const COLORS: Color[] = ['red', 'yellow', 'green', 'blue'];
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const TURN_MS = 30000;
export const DEAL_N = 7;

export interface Card { id: string; color: Color | 'wild'; kind: Kind; value?: number }
export interface ChatMsg { fromId: string; fromName: string; text: string; ts: number }

export interface Player {
  id: string; name: string; avatar?: string; isHost: boolean; connected: boolean;
  /** Engine-side bot player (no network connection, driven by the host). */
  isBot?: boolean;
  hand: Card[]; wins: number; points: number;
}

export interface GameState {
  roomCode: string;
  phase: Phase;
  round: number;
  config: UnoConfig;
  players: Player[];
  deck: Card[];
  discard: Card[];
  currentColor: Color;
  direction: 1 | -1;
  turn: string | null;
  turnEndsAt: number | null;
  /** Draw debt from stacked +2/+4 cards, owed by the turn player (0 when
   *  none). Only used when config.stacking is on; the turn player may
   *  answer with a +2/+4 to pass the debt on, or draw it and lose the turn. */
  drawDebt: number;
  /** The current player already drew this turn. */
  turnDrawn: boolean;
  /** Card drawn this turn (private — only the turn player sees it as playable-or-pass). */
  drawnCardId: string | null;
  /** Player sitting on 1 card who has not called UNO yet (public — anyone may catch them). */
  unoPending: string | null;
  /** Player who rang the bell early — on their turn with exactly 2 cards,
   *  before playing the second-to-last card. Playing down to 1 then
   *  creates no pending foul; drawing any card voids it. */
  unoArmed: string | null;
  /** A Wild Draw 4 awaiting the next player's decision (take the
   *  accumulated draw, or challenge). count is the whole stacked debt
   *  (4 when nothing was stacked). */
  pendingDraw4: { from: string; hadColor: boolean; count: number } | null;
  /** First-card Wild: this player must pick the starting color. */
  colorPickPending: string | null;
  /** Monotonic seq of UNO fouls (a new pending foul bumps it) — the
   *  "Còn 1 lá" banner's ack key, so a second foul by the same player in
   *  the same round re-shows the banner instead of staying acked. */
  unoFoulSeq: number;
  /** Last resolved challenge / UNO catch, for the visible feedback
   *  banner. seq bumps on every event so a repeated outcome re-shows. */
  lastEvent: { kind: 'challengeWin' | 'challengeLose' | 'caughtUno'; by: string | null; target: string | null; seq: number } | null;
  eventSeq: number;
  /** Forfeit winner: the round ended because the opponent left the
   *  table mid-round, not because someone shed their hand. */
  forfeitWinner: string | null;
  chat: ChatMsg[];
  winner: string | null;
  roundPoints: number;
}

export function createGame(code: string): GameState {
  return {
    roomCode: code, phase: 'lobby', round: 1, config: { ...DEFAULT_CONFIG }, players: [],
    deck: [], discard: [], currentColor: 'red', direction: 1,
    turn: null, turnEndsAt: null, drawDebt: 0, turnDrawn: false, drawnCardId: null,
    unoPending: null, unoArmed: null, pendingDraw4: null, colorPickPending: null,
    unoFoulSeq: 0, lastEvent: null, eventSeq: 0, forfeitWinner: null,
    chat: [], winner: null, roundPoints: 0,
  };
}

/** Bot names (Vietnamese first names — the UI prefixes them with 🤖). */
export const BOT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc', 'Quân', 'Trang'];

/** Add an engine-side bot to the lobby (host only). Returns the bot, or
 *  null when the room is full. Bots are always "connected" and count
 *  toward the minimum player count, so a table can start short-handed. */
export function addBot(s: GameState, rng: () => number = Math.random): Player | null {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map(p => p.name));
  const name = BOT_NAMES.find(n => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot: Player = {
    id: `bot-${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`, isHost: false, connected: true, isBot: true,
    hand: [], wins: 0, points: 0,
  };
  s.players.push(bot);
  return bot;
}

export function removeBot(s: GameState, id: string): boolean {
  const p = s.players.find(x => x.id === id);
  if (!p || !p.isBot) return false;
  s.players = s.players.filter(x => x.id !== id);
  return true;
}

/** The 108-card Uno deck. ids are unique per physical card. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const color of COLORS) {
    deck.push({ id: `${color}0-0`, color, kind: 'number', value: 0 });
    for (let v = 1; v <= 9; v++) for (let n = 0; n < 2; n++) deck.push({ id: `${color}${v}-${n}`, color, kind: 'number', value: v });
    for (const kind of ['skip', 'reverse', 'draw2'] as const) for (let n = 0; n < 2; n++) deck.push({ id: `${color}${kind}-${n}`, color, kind });
  }
  for (let n = 0; n < 4; n++) deck.push({ id: `wild-${n}`, color: 'wild', kind: 'wild' });
  for (let n = 0; n < 4; n++) deck.push({ id: `wild4-${n}`, color: 'wild', kind: 'wild4' });
  return deck;
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1));[arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

export function cardPoints(c: Card): number {
  if (c.kind === 'number') return c.value ?? 0;
  if (c.kind === 'wild' || c.kind === 'wild4') return 50;
  return 20;
}

export const topCard = (s: GameState): Card | null => s.discard.length ? s.discard[s.discard.length - 1] : null;
const byId = (s: GameState, id?: string | null) => s.players.find(p => p.id === id);

/** Is this card legal on the current top card + current color? */
export function isPlayable(card: Card, top: Card | null, currentColor: Color): boolean {
  if (card.color === 'wild') return true;
  if (!top) return true;
  if (card.color === currentColor) return true;
  if (card.kind === 'number' && top.kind === 'number' && card.value === top.value) return true;
  if (card.kind !== 'number' && card.kind === top.kind) return true;
  return false;
}

/** Move the discard pile (except its top card) back into the draw pile. */
export function reshuffle(s: GameState, rng: () => number = Math.random): void {
  if (s.discard.length <= 1) return;
  const top = s.discard.pop()!;
  s.deck = shuffle([...s.discard], rng);
  s.discard = [top];
}

/** Draw n cards for a player (reshuffling when the deck runs out). */
export function drawCards(s: GameState, p: Player, n: number, rng: () => number = Math.random): Card[] {
  const got: Card[] = [];
  // Drawing voids an early UNO call — the pre-call only covers playing
  // down to 1 card on the same turn.
  if (s.unoArmed === p.id) s.unoArmed = null;
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) reshuffle(s, rng);
    const c = s.deck.pop();
    if (!c) break;
    p.hand.push(c); got.push(c);
  }
  return got;
}

/** Deal 7 cards each and flip the first discard, applying the standard
 *  first-card rules (a Wild Draw 4 is shuffled back in; a Wild waits for
 *  the first player to pick a color; Skip / Reverse / Draw 2 hit the
 *  first player). */
export function deal(s: GameState, rng: () => number = Math.random): void {
  s.deck = shuffle(buildDeck(), rng);
  s.discard = [];
  s.direction = 1; s.unoPending = null; s.unoArmed = null; s.pendingDraw4 = null; s.colorPickPending = null;
  s.lastEvent = null; s.forfeitWinner = null;
  s.turnDrawn = false; s.drawnCardId = null; s.drawDebt = 0;
  for (const p of s.players) p.hand = [];
  for (let i = 0; i < DEAL_N; i++) for (const p of s.players) { const c = s.deck.pop(); if (c) p.hand.push(c); }
  // Flip the first card. A Wild Draw 4 goes back in and we flip again.
  let first: Card | undefined;
  do {
    first = s.deck.pop();
    if (first && first.kind === 'wild4') { s.deck.push(first); shuffle(s.deck, rng); first = undefined; }
  } while (!first);
  s.discard.push(first);
  s.currentColor = first.color === 'wild' ? 'red' : first.color;
  const firstPlayer = s.players[0];
  s.turn = firstPlayer.id;
  if (first.kind === 'wild') {
    // The first player picks the starting color before anyone plays.
    s.colorPickPending = firstPlayer.id;
  } else if (first.kind === 'skip') {
    advanceTurn(s, 1);
  } else if (first.kind === 'reverse') {
    s.direction = -1;
    if (s.players.length === 2) advanceTurn(s, 1); // 2-player: reverse acts as skip
  } else if (first.kind === 'draw2') {
    if (s.config.stacking) {
      // The first player owes 2 and may stack a +2/+4 onto it, or draw.
      s.drawDebt = 2;
    } else {
      drawCards(s, firstPlayer, 2, rng);
      advanceTurn(s, 1);
    }
  }
  s.turnEndsAt = Date.now() + TURN_MS;
}

/** Step the turn `steps` times in the current direction, landing only on
 *  connected players (a disconnected player's hand waits for them).
 *  When the turn holder has left, advance from the DEPARTED seat — walk
 *  the full seat order in the current direction — never jump to player
 *  #1 and skip the next live player. */
export function advanceTurn(s: GameState, steps = 1): void {
  const connected = s.players.filter(p => p.connected);
  if (!connected.length) { s.turn = null; return; }
  let idx = connected.findIndex(p => p.id === s.turn);
  if (idx < 0) {
    const seat = s.players.findIndex(p => p.id === s.turn);
    if (seat < 0) { idx = 0; }
    else {
      let cur = seat;
      for (let i = 0; i < steps; i++) {
        do { cur = (cur + s.direction + s.players.length) % s.players.length; } while (!s.players[cur].connected);
      }
      s.turn = s.players[cur].id;
      s.turnDrawn = false; s.drawnCardId = null;
      s.turnEndsAt = Date.now() + TURN_MS;
      return;
    }
  }
  for (let i = 0; i < steps; i++) idx = (idx + s.direction + connected.length) % connected.length;
  s.turn = connected[idx].id;
  s.turnDrawn = false; s.drawnCardId = null;
  s.turnEndsAt = Date.now() + TURN_MS;
}

/** The UNO foul settles when the NEXT player acts: if the 1-card player
 *  still hasn't called UNO by then, they draw 2. No-op when the
 *  must-call-UNO rule is off (no foul exists). */
export function settleUnoPending(s: GameState, actorId: string, rng: () => number = Math.random): void {
  if (!s.config.mustCallUno) return;
  if (!s.unoPending || s.unoPending === actorId) return;
  const foul = byId(s, s.unoPending);
  if (foul && foul.hand.length === 1) drawCards(s, foul, 2, rng);
  s.unoPending = null;
}

function finishRound(s: GameState, winner: Player): void {
  let points = 0;
  for (const p of s.players) if (p.id !== winner.id) for (const c of p.hand) points += cardPoints(c);
  winner.points += points; winner.wins++;
  s.winner = winner.id; s.roundPoints = points; s.phase = 'results';
  s.turn = null; s.turnEndsAt = null; s.pendingDraw4 = null; s.unoPending = null; s.unoArmed = null;
  s.colorPickPending = null; s.forfeitWinner = null;
  s.drawDebt = 0;
}

/** End the round as a forfeit win: only one connected player remains
 *  (the opponent left mid-round). The survivor scores the points left
 *  in the other hands, like a normal win, and forfeitWinner marks the
 *  result so the UI says WHY the round ended instead of silently
 *  handing out a solo game. RULE CHANGE: a 2-player game no longer
 *  continues as solitaire after the opponent leaves. */
export function forfeitRound(s: GameState, winner: Player): void {
  if (s.phase !== 'playing') return;
  finishRound(s, winner);
  s.forfeitWinner = winner.id;
}

/** Apply a mid-round disconnect to the state (the caller marks the
 *  player disconnected first). Pending decisions die with the departed
 *  player or move to the next live player — they never land on the
 *  wrong seat: a +4 / stacked debt owed by the departed turn player is
 *  voided, a first-card Wild pick moves to the new turn player, and
 *  when only one connected player remains the round ends as a forfeit
 *  win for the survivor. No-op outside 'playing'. */
export function applyDisconnect(s: GameState, playerId: string): void {
  if (s.phase !== 'playing') return;
  const wasTurn = s.turn === playerId;
  if (wasTurn && (s.pendingDraw4 || s.drawDebt > 0)) { s.pendingDraw4 = null; s.drawDebt = 0; }
  const hadColorPick = s.colorPickPending === playerId;
  if (wasTurn) advanceTurn(s, 1);
  if (hadColorPick) s.colorPickPending = s.turn;
  const connected = s.players.filter(p => p.connected);
  if (connected.length === 1) forfeitRound(s, connected[0]);
  else if (!connected.length) { s.turn = null; s.turnEndsAt = null; }
}

/* ---------- turn actions (all validated; each returns whether it landed) ---------- */

/** Is this card legal to play right now? The base match rule, plus the
 *  stacking debt: while a +2/+4 debt is owed, only a +2/+4 may answer it. */
export function canPlayCard(s: GameState, card: Card): boolean {
  if (!isPlayable(card, topCard(s), s.currentColor)) return false;
  if (s.drawDebt > 0 && card.kind !== 'draw2' && card.kind !== 'wild4') return false;
  return true;
}

export function playCard(s: GameState, player: Player, cardId: string, color?: Color, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id) return false;
  if (s.pendingDraw4 || s.colorPickPending) return false; // decision turns only
  const card = player.hand.find(c => c.id === cardId);
  if (!card) return false;
  if (!canPlayCard(s, card)) return false;
  // After drawing, only the drawn card may be played this turn.
  if (s.turnDrawn && s.drawnCardId !== cardId) return false;
  if ((card.kind === 'wild' || card.kind === 'wild4') && (!color || !COLORS.includes(color))) return false;
  settleUnoPending(s, player.id, rng);
  // The Wild Draw 4 challenge is about the color in play BEFORE the wild
  // was played — capture it before the chosen color overwrites it.
  const prevColor = s.currentColor;
  player.hand = player.hand.filter(c => c.id !== cardId);
  s.discard.push(card);
  s.currentColor = card.kind === 'wild' || card.kind === 'wild4' ? color! : (card.color as Color);
  s.turnDrawn = false; s.drawnCardId = null;
  if (player.hand.length === 0) { finishRound(s, player); return true; }
  if (player.hand.length === 1 && s.config.mustCallUno) {
    if (s.unoArmed === player.id) { s.unoPending = null; }
    else { s.unoPending = player.id; s.unoFoulSeq++; }
    s.unoArmed = null;
  }
  if (card.kind === 'skip') {
    advanceTurn(s, 2);
  } else if (card.kind === 'reverse') {
    s.direction = (s.direction * -1) as 1 | -1;
    advanceTurn(s, s.players.length === 2 ? 0 : 1); // 2-player: reverse acts as skip
  } else if (card.kind === 'draw2') {
    if (s.config.stacking) {
      // The debt grows and passes to the next player, who may stack a
      // +2/+4 onto it or draw the whole pile and lose the turn.
      // Being hit by a +2 also voids a pre-called UNO (the player draws).
      const target = nextPlayer(s, 1);
      if (target && s.unoArmed === target.id) s.unoArmed = null;
      s.drawDebt += 2;
      advanceTurn(s, 1);
    } else {
      const next = nextPlayer(s, 1);
      if (next) drawCards(s, next, 2, rng);
      advanceTurn(s, 2);
    }
  } else if (card.kind === 'wild4') {
    // The next player decides: take the accumulated draw, or challenge
    // the +4. hadColor is judged on the remaining hand against the
    // pre-play color. A +4 played onto a stack adds 4 to the debt.
    const hadColor = player.hand.some(c => c.color === prevColor);
    s.drawDebt += 4;
    s.pendingDraw4 = { from: player.id, hadColor, count: s.drawDebt };
    advanceTurn(s, 1);
  } else {
    advanceTurn(s, 1);
  }
  return true;
}

/** The player after `steps` steps (connected only), without moving the turn.
 *  Same departed-seat rule as advanceTurn: never resolve from player #1. */
export function nextPlayer(s: GameState, steps = 1): Player | null {
  const connected = s.players.filter(p => p.connected);
  if (!connected.length) return null;
  let idx = connected.findIndex(p => p.id === s.turn);
  if (idx < 0) {
    const seat = s.players.findIndex(p => p.id === s.turn);
    if (seat < 0) return connected[0];
    let cur = seat;
    for (let i = 0; i < steps; i++) {
      do { cur = (cur + s.direction + s.players.length) % s.players.length; } while (!s.players[cur].connected);
    }
    return s.players[cur];
  }
  for (let i = 0; i < steps; i++) idx = (idx + s.direction + connected.length) % connected.length;
  return connected[idx];
}

export function drawCard(s: GameState, player: Player, rng: () => number = Math.random): Card | null {
  if (s.phase !== 'playing' || s.turn !== player.id) return null;
  if (s.pendingDraw4 || s.colorPickPending) return null;
  if (s.turnDrawn) return null; // one draw per turn
  settleUnoPending(s, player.id, rng);
  if (s.unoPending === player.id) s.unoPending = null; // drawing grows the hand past 1
  // A stacked +2/+4 debt is taken whole, and the turn is lost.
  if (s.drawDebt > 0) {
    const owed = s.drawDebt;
    s.drawDebt = 0;
    drawCards(s, player, owed, rng);
    s.turnDrawn = true;
    advanceTurn(s, 1);
    return null;
  }
  if (s.config.drawUntilPlayable) {
    // Keep drawing until a playable card appears (the deck is finite —
    // the loop ends when nothing is left to draw).
    let card: Card | null = null;
    for (;;) {
      const got = drawCards(s, player, 1, rng);
      const c = got[0] ?? null;
      if (!c) break;
      card = c;
      if (isPlayable(c, topCard(s), s.currentColor)) break;
    }
    s.turnDrawn = true;
    if (card && isPlayable(card, topCard(s), s.currentColor)) {
      s.drawnCardId = card.id; // may play it at once, or pass
    } else {
      s.drawnCardId = null;
      advanceTurn(s, 1);
    }
    return card;
  }
  const got = drawCards(s, player, 1, rng);
  const card = got[0] ?? null;
  s.turnDrawn = true;
  if (card && isPlayable(card, topCard(s), s.currentColor)) {
    s.drawnCardId = card.id; // may play it at once, or pass
  } else {
    s.drawnCardId = null;
    advanceTurn(s, 1);
  }
  return card;
}

export function passTurn(s: GameState, player: Player): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id) return false;
  if (!s.turnDrawn || !s.drawnCardId) return false; // only after drawing a playable card
  advanceTurn(s, 1);
  return true;
}

export function callUno(s: GameState, player: Player): boolean {
  if (!s.config.mustCallUno) return false; // rule off: the bell does nothing
  if (s.unoPending === player.id) { s.unoPending = null; return true; }
  // Pre-call: on your turn with exactly 2 cards, ring the bell BEFORE
  // playing your second-to-last card — playing down to 1 then creates
  // no pending foul.
  if (s.phase === 'playing' && s.turn === player.id && player.hand.length === 2) {
    s.unoArmed = player.id;
    return true;
  }
  return false;
}

/** Catch a player sitting on 1 card without calling UNO: they draw 2. */
export function catchUno(s: GameState, player: Player, targetId: string, rng: () => number = Math.random): boolean {
  if (!s.config.mustCallUno) return false; // rule off: nothing to catch
  if (s.phase !== 'playing') return false;
  if (s.unoPending !== targetId || player.id === targetId) return false;
  const target = byId(s, targetId);
  if (!target || target.hand.length !== 1) return false;
  drawCards(s, target, 2, rng);
  s.unoPending = null;
  s.lastEvent = { kind: 'caughtUno', by: player.id, target: targetId, seq: ++s.eventSeq };
  return true;
}

/** Take the accumulated draw from a Wild Draw 4 (and lose the turn). */
export function takeDraw4(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id || !s.pendingDraw4) return false;
  drawCards(s, player, s.pendingDraw4.count, rng);
  s.pendingDraw4 = null;
  s.drawDebt = 0;
  advanceTurn(s, 1);
  return true;
}

/** Challenge a Wild Draw 4. If the +4 player held a card of the color in
 *  play, THEY draw 4 and the challenger keeps their turn (a successful
 *  challenge also breaks the stack — the earlier debt is void); otherwise
 *  the challenger draws the whole accumulated debt + 2 and loses the turn. */
export function challengeWild4(s: GameState, player: Player, rng: () => number = Math.random): boolean {
  if (s.phase !== 'playing' || s.turn !== player.id || !s.pendingDraw4) return false;
  const { from, hadColor, count } = s.pendingDraw4;
  s.pendingDraw4 = null;
  s.drawDebt = 0;
  s.lastEvent = { kind: hadColor ? 'challengeWin' : 'challengeLose', by: player.id, target: from, seq: ++s.eventSeq };
  if (hadColor) {
    const bluffer = byId(s, from);
    if (bluffer) drawCards(s, bluffer, 4, rng);
    // Challenger keeps the turn: fresh timer, no draw yet.
    s.turnDrawn = false; s.drawnCardId = null;
    s.turnEndsAt = Date.now() + TURN_MS;
  } else {
    drawCards(s, player, count + 2, rng);
    advanceTurn(s, 1);
  }
  return true;
}

/** Pick the starting color after a first-card Wild. */
export function pickColor(s: GameState, player: Player, color: Color): boolean {
  if (s.phase !== 'playing' || s.colorPickPending !== player.id) return false;
  if (!COLORS.includes(color)) return false;
  s.currentColor = color;
  s.colorPickPending = null;
  s.turnEndsAt = Date.now() + TURN_MS;
  return true;
}

/** The turn timer's default for a player who forgot to act (the
 *  platform's rule: a forgotten action gets a sensible default, never a
 *  silent skip). Decision turns resolve to their safe default (take the
 *  accumulated draw, or a random color); a stacked debt is taken whole;
 *  otherwise the player draws — 1 card, or until playable when that rule
 *  is on — and the turn passes; a drawn card that was playable is simply kept. */
export function autoTurn(s: GameState, rng: () => number = Math.random): void {
  if (s.phase !== 'playing' || !s.turn) return;
  const me = byId(s, s.turn);
  if (!me) { advanceTurn(s, 1); return; }
  // Safety net for a first-card Wild whose picker left without the
  // disconnect path clearing it: the pick moves to the live turn
  // player instead of stalling the round forever.
  if (s.colorPickPending && s.colorPickPending !== me.id) {
    const holder = byId(s, s.colorPickPending);
    if (!holder || !holder.connected) s.colorPickPending = me.id;
  }
  if (s.colorPickPending === me.id) {
    s.currentColor = COLORS[Math.floor(rng() * COLORS.length)];
    s.colorPickPending = null;
    s.turnEndsAt = Date.now() + TURN_MS;
    return;
  }
  if (s.pendingDraw4) { takeDraw4(s, me, rng); return; }
  // A stacked debt is taken whole (drawCard advances the turn itself).
  if (s.drawDebt > 0) { drawCard(s, me, rng); return; }
  settleUnoPending(s, me.id, rng);
  if (!s.turnDrawn) {
    // drawCard() applies the draw-until-playable rule when it is on;
    // a playable drawn card is simply kept, and the turn passes either
    // way — drawCard already advanced when the card was unplayable.
    const before = s.turn;
    drawCard(s, me, rng);
    if (s.turn === before) advanceTurn(s, 1);
    return;
  }
  advanceTurn(s, 1);
}

/* ---------- state views ---------- */

export function publicState(s: GameState) {
  return {
    roomCode: s.roomCode, phase: s.phase, round: s.round,
    config: s.config,
    turn: s.turn, direction: s.direction, currentColor: s.currentColor,
    topCard: topCard(s), deckCount: s.deck.length, discardCount: s.discard.length,
    turnEndsAt: s.turnEndsAt, turnDrawn: s.turnDrawn,
    drawDebt: s.drawDebt,
    unoPending: s.unoPending,
    unoArmed: s.unoArmed,
    unoFoulSeq: s.unoFoulSeq,
    lastEvent: s.lastEvent,
    forfeitWinner: s.forfeitWinner,
    // hadColor stays private — only the fact of the challenge is public.
    pendingDraw4: s.pendingDraw4 ? { from: s.pendingDraw4.from, count: s.pendingDraw4.count } : null,
    colorPickPending: s.colorPickPending,
    winner: s.winner, roundPoints: s.roundPoints,
    chat: s.chat,
    players: s.players.map(p => ({
      id: p.id, name: p.name, avatar: p.avatar ?? null, isHost: p.isHost, connected: p.connected, isBot: !!p.isBot,
      handCount: p.hand.length, wins: p.wins, points: p.points,
      /** Display-only: points the cards left in this hand are worth
       *  (sum of cardPoints). The results screen shows it as
       *  "Còn N lá · X điểm". NOT a score — no rule reads it. */
      handPoints: p.hand.reduce((a, c) => a + cardPoints(c), 0),
    })),
  };
}

export function privateState(s: GameState, me: Player) {
  return {
    myHand: me.hand,
    // The card I drew this turn, if it is playable — I may play it or pass.
    drawnCardId: s.turn === me.id && s.turnDrawn ? s.drawnCardId : null,
  };
}
