// games/uno/logic.ts
var DEFAULT_CONFIG = { stacking: true, mustCallUno: true, drawUntilPlayable: false };
var COLORS = ["red", "yellow", "green", "blue"];
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 10;
var TURN_MS = 3e4;
var DEAL_N = 7;
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    deck: [],
    discard: [],
    currentColor: "red",
    direction: 1,
    turn: null,
    turnEndsAt: null,
    drawDebt: 0,
    turnDrawn: false,
    drawnCardId: null,
    unoPending: null,
    unoArmed: null,
    pendingDraw4: null,
    colorPickPending: null,
    unoFoulSeq: 0,
    lastEvent: null,
    eventSeq: 0,
    forfeitWinner: null,
    chat: [],
    winner: null,
    roundPoints: 0
  };
}
var BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh", "Ng\u1ECDc", "Ph\xFAc", "Qu\xE2n", "Trang"];
function addBot(s, rng = Math.random) {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot = {
    id: `bot-${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`,
    isHost: false,
    connected: true,
    isBot: true,
    hand: [],
    wins: 0,
    points: 0
  };
  s.players.push(bot);
  return bot;
}
function removeBot(s, id) {
  const p = s.players.find((x) => x.id === id);
  if (!p || !p.isBot) return false;
  s.players = s.players.filter((x) => x.id !== id);
  return true;
}
function buildDeck() {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ id: `${color}0-0`, color, kind: "number", value: 0 });
    for (let v = 1; v <= 9; v++) for (let n = 0; n < 2; n++) deck.push({ id: `${color}${v}-${n}`, color, kind: "number", value: v });
    for (const kind of ["skip", "reverse", "draw2"]) for (let n = 0; n < 2; n++) deck.push({ id: `${color}${kind}-${n}`, color, kind });
  }
  for (let n = 0; n < 4; n++) deck.push({ id: `wild-${n}`, color: "wild", kind: "wild" });
  for (let n = 0; n < 4; n++) deck.push({ id: `wild4-${n}`, color: "wild", kind: "wild4" });
  return deck;
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function cardPoints(c) {
  if (c.kind === "number") return c.value ?? 0;
  if (c.kind === "wild" || c.kind === "wild4") return 50;
  return 20;
}
var topCard = (s) => s.discard.length ? s.discard[s.discard.length - 1] : null;
var byId = (s, id) => s.players.find((p) => p.id === id);
function isPlayable(card, top, currentColor) {
  if (card.color === "wild") return true;
  if (!top) return true;
  if (card.color === currentColor) return true;
  if (card.kind === "number" && top.kind === "number" && card.value === top.value) return true;
  if (card.kind !== "number" && card.kind === top.kind) return true;
  return false;
}
function reshuffle(s, rng = Math.random) {
  if (s.discard.length <= 1) return;
  const top = s.discard.pop();
  s.deck = shuffle([...s.discard], rng);
  s.discard = [top];
}
function drawCards(s, p, n, rng = Math.random) {
  const got = [];
  if (s.unoArmed === p.id) s.unoArmed = null;
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) reshuffle(s, rng);
    const c = s.deck.pop();
    if (!c) break;
    p.hand.push(c);
    got.push(c);
  }
  return got;
}
function deal(s, rng = Math.random) {
  s.deck = shuffle(buildDeck(), rng);
  s.discard = [];
  s.direction = 1;
  s.unoPending = null;
  s.unoArmed = null;
  s.pendingDraw4 = null;
  s.colorPickPending = null;
  s.lastEvent = null;
  s.forfeitWinner = null;
  s.turnDrawn = false;
  s.drawnCardId = null;
  s.drawDebt = 0;
  for (const p of s.players) p.hand = [];
  for (let i = 0; i < DEAL_N; i++) for (const p of s.players) {
    const c = s.deck.pop();
    if (c) p.hand.push(c);
  }
  let first;
  do {
    first = s.deck.pop();
    if (first && first.kind === "wild4") {
      s.deck.push(first);
      shuffle(s.deck, rng);
      first = void 0;
    }
  } while (!first);
  s.discard.push(first);
  s.currentColor = first.color === "wild" ? "red" : first.color;
  const firstPlayer = s.players[0];
  s.turn = firstPlayer.id;
  if (first.kind === "wild") {
    s.colorPickPending = firstPlayer.id;
  } else if (first.kind === "skip") {
    advanceTurn(s, 1);
  } else if (first.kind === "reverse") {
    s.direction = -1;
    if (s.players.length === 2) advanceTurn(s, 1);
  } else if (first.kind === "draw2") {
    if (s.config.stacking) {
      s.drawDebt = 2;
    } else {
      drawCards(s, firstPlayer, 2, rng);
      advanceTurn(s, 1);
    }
  }
  s.turnEndsAt = Date.now() + TURN_MS;
}
function advanceTurn(s, steps = 1) {
  const connected = s.players.filter((p) => p.connected);
  if (!connected.length) {
    s.turn = null;
    return;
  }
  let idx = connected.findIndex((p) => p.id === s.turn);
  if (idx < 0) {
    const seat = s.players.findIndex((p) => p.id === s.turn);
    if (seat < 0) {
      idx = 0;
    } else {
      let cur = seat;
      for (let i = 0; i < steps; i++) {
        do {
          cur = (cur + s.direction + s.players.length) % s.players.length;
        } while (!s.players[cur].connected);
      }
      s.turn = s.players[cur].id;
      s.turnDrawn = false;
      s.drawnCardId = null;
      s.turnEndsAt = Date.now() + TURN_MS;
      return;
    }
  }
  for (let i = 0; i < steps; i++) idx = (idx + s.direction + connected.length) % connected.length;
  s.turn = connected[idx].id;
  s.turnDrawn = false;
  s.drawnCardId = null;
  s.turnEndsAt = Date.now() + TURN_MS;
}
function settleUnoPending(s, actorId, rng = Math.random) {
  if (!s.config.mustCallUno) return;
  if (!s.unoPending || s.unoPending === actorId) return;
  const foul = byId(s, s.unoPending);
  if (foul && foul.hand.length === 1) drawCards(s, foul, 2, rng);
  s.unoPending = null;
}
function finishRound(s, winner) {
  let points = 0;
  for (const p of s.players) if (p.id !== winner.id) for (const c of p.hand) points += cardPoints(c);
  winner.points += points;
  winner.wins++;
  s.winner = winner.id;
  s.roundPoints = points;
  s.phase = "results";
  s.turn = null;
  s.turnEndsAt = null;
  s.pendingDraw4 = null;
  s.unoPending = null;
  s.unoArmed = null;
  s.colorPickPending = null;
  s.forfeitWinner = null;
  s.drawDebt = 0;
}
function forfeitRound(s, winner) {
  if (s.phase !== "playing") return;
  finishRound(s, winner);
  s.forfeitWinner = winner.id;
}
function applyDisconnect(s, playerId) {
  if (s.phase !== "playing") return;
  const wasTurn = s.turn === playerId;
  if (wasTurn && (s.pendingDraw4 || s.drawDebt > 0)) {
    s.pendingDraw4 = null;
    s.drawDebt = 0;
  }
  const hadColorPick = s.colorPickPending === playerId;
  if (wasTurn) advanceTurn(s, 1);
  if (hadColorPick) s.colorPickPending = s.turn;
  const connected = s.players.filter((p) => p.connected);
  if (connected.length === 1) forfeitRound(s, connected[0]);
  else if (!connected.length) {
    s.turn = null;
    s.turnEndsAt = null;
  }
}
function canPlayCard(s, card) {
  if (!isPlayable(card, topCard(s), s.currentColor)) return false;
  if (s.drawDebt > 0 && card.kind !== "draw2" && card.kind !== "wild4") return false;
  return true;
}
function playCard(s, player, cardId, color, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id) return false;
  if (s.pendingDraw4 || s.colorPickPending) return false;
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  if (!canPlayCard(s, card)) return false;
  if (s.turnDrawn && s.drawnCardId !== cardId) return false;
  if ((card.kind === "wild" || card.kind === "wild4") && (!color || !COLORS.includes(color))) return false;
  settleUnoPending(s, player.id, rng);
  const prevColor = s.currentColor;
  player.hand = player.hand.filter((c) => c.id !== cardId);
  s.discard.push(card);
  s.currentColor = card.kind === "wild" || card.kind === "wild4" ? color : card.color;
  s.turnDrawn = false;
  s.drawnCardId = null;
  if (player.hand.length === 0) {
    finishRound(s, player);
    return true;
  }
  if (player.hand.length === 1 && s.config.mustCallUno) {
    if (s.unoArmed === player.id) {
      s.unoPending = null;
    } else {
      s.unoPending = player.id;
      s.unoFoulSeq++;
    }
    s.unoArmed = null;
  }
  if (card.kind === "skip") {
    advanceTurn(s, 2);
  } else if (card.kind === "reverse") {
    s.direction = s.direction * -1;
    advanceTurn(s, s.players.length === 2 ? 0 : 1);
  } else if (card.kind === "draw2") {
    if (s.config.stacking) {
      const target = nextPlayer(s, 1);
      if (target && s.unoArmed === target.id) s.unoArmed = null;
      s.drawDebt += 2;
      advanceTurn(s, 1);
    } else {
      const next = nextPlayer(s, 1);
      if (next) drawCards(s, next, 2, rng);
      advanceTurn(s, 2);
    }
  } else if (card.kind === "wild4") {
    const hadColor = player.hand.some((c) => c.color === prevColor);
    s.drawDebt += 4;
    s.pendingDraw4 = { from: player.id, hadColor, count: s.drawDebt };
    advanceTurn(s, 1);
  } else {
    advanceTurn(s, 1);
  }
  return true;
}
function nextPlayer(s, steps = 1) {
  const connected = s.players.filter((p) => p.connected);
  if (!connected.length) return null;
  let idx = connected.findIndex((p) => p.id === s.turn);
  if (idx < 0) {
    const seat = s.players.findIndex((p) => p.id === s.turn);
    if (seat < 0) return connected[0];
    let cur = seat;
    for (let i = 0; i < steps; i++) {
      do {
        cur = (cur + s.direction + s.players.length) % s.players.length;
      } while (!s.players[cur].connected);
    }
    return s.players[cur];
  }
  for (let i = 0; i < steps; i++) idx = (idx + s.direction + connected.length) % connected.length;
  return connected[idx];
}
function drawCard(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id) return null;
  if (s.pendingDraw4 || s.colorPickPending) return null;
  if (s.turnDrawn) return null;
  settleUnoPending(s, player.id, rng);
  if (s.unoPending === player.id) s.unoPending = null;
  if (s.drawDebt > 0) {
    const owed = s.drawDebt;
    s.drawDebt = 0;
    drawCards(s, player, owed, rng);
    s.turnDrawn = true;
    advanceTurn(s, 1);
    return null;
  }
  if (s.config.drawUntilPlayable) {
    let card2 = null;
    for (; ; ) {
      const got2 = drawCards(s, player, 1, rng);
      const c = got2[0] ?? null;
      if (!c) break;
      card2 = c;
      if (isPlayable(c, topCard(s), s.currentColor)) break;
    }
    s.turnDrawn = true;
    if (card2 && isPlayable(card2, topCard(s), s.currentColor)) {
      s.drawnCardId = card2.id;
    } else {
      s.drawnCardId = null;
      advanceTurn(s, 1);
    }
    return card2;
  }
  const got = drawCards(s, player, 1, rng);
  const card = got[0] ?? null;
  s.turnDrawn = true;
  if (card && isPlayable(card, topCard(s), s.currentColor)) {
    s.drawnCardId = card.id;
  } else {
    s.drawnCardId = null;
    advanceTurn(s, 1);
  }
  return card;
}
function passTurn(s, player) {
  if (s.phase !== "playing" || s.turn !== player.id) return false;
  if (!s.turnDrawn || !s.drawnCardId) return false;
  advanceTurn(s, 1);
  return true;
}
function callUno(s, player) {
  if (!s.config.mustCallUno) return false;
  if (s.unoPending === player.id) {
    s.unoPending = null;
    return true;
  }
  if (s.phase === "playing" && s.turn === player.id && player.hand.length === 2) {
    s.unoArmed = player.id;
    return true;
  }
  return false;
}
function catchUno(s, player, targetId, rng = Math.random) {
  if (!s.config.mustCallUno) return false;
  if (s.phase !== "playing") return false;
  if (s.unoPending !== targetId || player.id === targetId) return false;
  const target = byId(s, targetId);
  if (!target || target.hand.length !== 1) return false;
  drawCards(s, target, 2, rng);
  s.unoPending = null;
  s.lastEvent = { kind: "caughtUno", by: player.id, target: targetId, seq: ++s.eventSeq };
  return true;
}
function takeDraw4(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !s.pendingDraw4) return false;
  drawCards(s, player, s.pendingDraw4.count, rng);
  s.pendingDraw4 = null;
  s.drawDebt = 0;
  advanceTurn(s, 1);
  return true;
}
function challengeWild4(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !s.pendingDraw4) return false;
  const { from, hadColor, count } = s.pendingDraw4;
  s.pendingDraw4 = null;
  s.drawDebt = 0;
  s.lastEvent = { kind: hadColor ? "challengeWin" : "challengeLose", by: player.id, target: from, seq: ++s.eventSeq };
  if (hadColor) {
    const bluffer = byId(s, from);
    if (bluffer) drawCards(s, bluffer, 4, rng);
    s.turnDrawn = false;
    s.drawnCardId = null;
    s.turnEndsAt = Date.now() + TURN_MS;
  } else {
    drawCards(s, player, count + 2, rng);
    advanceTurn(s, 1);
  }
  return true;
}
function pickColor(s, player, color) {
  if (s.phase !== "playing" || s.colorPickPending !== player.id) return false;
  if (!COLORS.includes(color)) return false;
  s.currentColor = color;
  s.colorPickPending = null;
  s.turnEndsAt = Date.now() + TURN_MS;
  return true;
}
function autoTurn(s, rng = Math.random) {
  if (s.phase !== "playing" || !s.turn) return;
  const me = byId(s, s.turn);
  if (!me) {
    advanceTurn(s, 1);
    return;
  }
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
  if (s.pendingDraw4) {
    takeDraw4(s, me, rng);
    return;
  }
  if (s.drawDebt > 0) {
    drawCard(s, me, rng);
    return;
  }
  settleUnoPending(s, me.id, rng);
  if (!s.turnDrawn) {
    const before = s.turn;
    drawCard(s, me, rng);
    if (s.turn === before) advanceTurn(s, 1);
    return;
  }
  advanceTurn(s, 1);
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turn: s.turn,
    direction: s.direction,
    currentColor: s.currentColor,
    topCard: topCard(s),
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    turnEndsAt: s.turnEndsAt,
    turnDrawn: s.turnDrawn,
    drawDebt: s.drawDebt,
    unoPending: s.unoPending,
    unoArmed: s.unoArmed,
    unoFoulSeq: s.unoFoulSeq,
    lastEvent: s.lastEvent,
    forfeitWinner: s.forfeitWinner,
    // hadColor stays private — only the fact of the challenge is public.
    pendingDraw4: s.pendingDraw4 ? { from: s.pendingDraw4.from, count: s.pendingDraw4.count } : null,
    colorPickPending: s.colorPickPending,
    winner: s.winner,
    roundPoints: s.roundPoints,
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      handCount: p.hand.length,
      wins: p.wins,
      points: p.points,
      /** Display-only: points the cards left in this hand are worth
       *  (sum of cardPoints). The results screen shows it as
       *  "Còn N lá · X điểm". NOT a score — no rule reads it. */
      handPoints: p.hand.reduce((a, c) => a + cardPoints(c), 0)
    }))
  };
}
function privateState(s, me) {
  return {
    myHand: me.hand,
    // The card I drew this turn, if it is playable — I may play it or pass.
    drawnCardId: s.turn === me.id && s.turnDrawn ? s.drawnCardId : null
  };
}
export {
  BOT_NAMES,
  COLORS,
  DEAL_N,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  TURN_MS,
  addBot,
  advanceTurn,
  applyDisconnect,
  autoTurn,
  buildDeck,
  callUno,
  canPlayCard,
  cardPoints,
  catchUno,
  challengeWild4,
  createGame,
  deal,
  drawCard,
  drawCards,
  forfeitRound,
  isPlayable,
  nextPlayer,
  passTurn,
  pickColor,
  playCard,
  privateState,
  publicState,
  removeBot,
  reshuffle,
  settleUnoPending,
  shuffle,
  takeDraw4,
  topCard
};
