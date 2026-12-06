// games/love-letter/logic.ts
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 6;
var CARD_VALUE = {
  spy: 0,
  guard: 1,
  priest: 2,
  baron: 3,
  handmaid: 4,
  prince: 5,
  chancellor: 6,
  king: 7,
  countess: 8,
  princess: 9
};
var CARD_COUNT = {
  spy: 2,
  guard: 6,
  priest: 2,
  baron: 2,
  handmaid: 2,
  prince: 2,
  chancellor: 2,
  king: 1,
  countess: 1,
  princess: 1
};
var GUESSABLE = ["spy", "priest", "baron", "handmaid", "prince", "chancellor", "king", "countess", "princess"];
var DEFAULT_CONFIG = { turnSeconds: 60, quickMode: false };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    deck: [],
    setAside: null,
    faceUpRemoved: [],
    turn: null,
    turnEndsAt: null,
    pendingAction: null,
    seenHands: {},
    lastPlay: null,
    recentPlays: [],
    roundWinners: [],
    roundResult: null,
    tokensToWin: 4,
    sessionWinner: null,
    nextFirstPlayerId: null,
    chat: []
  };
}
function buildDeck() {
  const deck = [];
  Object.keys(CARD_COUNT).forEach((kind) => {
    for (let n = 0; n < CARD_COUNT[kind]; n++) deck.push({ id: `${kind}-${n}`, kind, value: CARD_VALUE[kind] });
  });
  return deck;
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function tokensFor(playerCount, quickMode) {
  if (quickMode) return 3;
  return playerCount === 2 ? 6 : playerCount === 3 ? 5 : playerCount === 4 ? 4 : 3;
}
var BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh"];
var botSeq = 0;
function addBot(s, rng = Math.random) {
  if (s.players.length >= MAX_PLAYERS) return null;
  const used = new Set(s.players.map((p) => p.name));
  const name = BOT_NAMES.find((n) => !used.has(`Bot ${n}`)) ?? `Bot ${s.players.length + 1}`;
  const bot = {
    id: `bot-${(botSeq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}${Date.now().toString(36)}`,
    name: `Bot ${name}`,
    isHost: false,
    connected: true,
    isBot: true,
    hand: [],
    discardPile: [],
    protected: false,
    inRound: true,
    tokens: 0,
    roundWins: 0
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
var byId = (s, id) => s.players.find((p) => p.id === id);
var alive = (s) => s.players.filter((p) => p.inRound);
function legalPlays(s, player) {
  const kinds = player.hand.map((c) => c.kind);
  if (kinds.includes("countess") && (kinds.includes("king") || kinds.includes("prince"))) {
    return player.hand.filter((c) => c.kind === "countess");
  }
  return [...player.hand];
}
function validTargets(s, actor, type) {
  return s.players.filter((p) => {
    if (!p.inRound || p.protected) return false;
    if (p.id === actor.id) return type === "prince";
    return true;
  });
}
function startRound(s, rng = Math.random) {
  s.deck = shuffle(buildDeck(), rng);
  s.setAside = s.deck.pop() ?? null;
  s.faceUpRemoved = [];
  if (s.players.length === 2) {
    for (let i = 0; i < 3; i++) {
      const c = s.deck.pop();
      if (c) s.faceUpRemoved.push(c);
    }
  }
  for (const p of s.players) {
    p.hand = [];
    p.discardPile = [];
    p.protected = false;
    p.inRound = true;
    const c = s.deck.pop();
    if (c) p.hand.push(c);
  }
  s.pendingAction = null;
  s.seenHands = {};
  s.lastPlay = null;
  s.recentPlays = [];
  s.roundWinners = [];
  s.roundResult = null;
  s.tokensToWin = tokensFor(s.players.length, s.config.quickMode);
  s.phase = "playing";
  const first = (s.nextFirstPlayerId ? byId(s, s.nextFirstPlayerId) : void 0) ?? s.players[Math.floor(rng() * s.players.length)];
  s.nextFirstPlayerId = null;
  beginTurn(s, first);
}
function beginTurn(s, player) {
  s.turn = player.id;
  player.protected = false;
  const c = s.deck.pop();
  if (c) player.hand.push(c);
  s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
}
function advanceTurn(s) {
  const order = s.players.filter((p) => p.inRound && p.connected);
  if (!order.length) {
    s.turn = null;
    s.turnEndsAt = null;
    return;
  }
  let idx = order.findIndex((p) => p.id === s.turn);
  if (idx < 0) idx = 0;
  else idx = (idx + 1) % order.length;
  beginTurn(s, order[idx]);
}
function knockOut(s, player) {
  player.inRound = false;
  player.protected = false;
  if (player.hand.length) {
    player.discardPile.push(...player.hand);
    player.hand = [];
  }
  for (const viewerId of Object.keys(s.seenHands)) {
    if (s.seenHands[viewerId].targetId === player.id) delete s.seenHands[viewerId];
  }
}
function clearPeeksOn(s, targetId) {
  for (const viewerId of Object.keys(s.seenHands)) {
    if (s.seenHands[viewerId].targetId === targetId) delete s.seenHands[viewerId];
  }
}
function endTurn(s, rng = Math.random) {
  s.pendingAction = null;
  const alivePlayers = alive(s);
  if (alivePlayers.length === 1) {
    const w = alivePlayers[0];
    const hands = {};
    if (w.hand[0]) hands[w.id] = w.hand[0];
    finishRound(s, [w.id], { reason: "last-standing", hands }, rng);
    return;
  }
  if (s.deck.length === 0) {
    const best = Math.max(...alivePlayers.map((p) => p.hand[0]?.value ?? -1));
    const handTied = alivePlayers.filter((p) => (p.hand[0]?.value ?? -1) === best);
    const discardTotal = (p) => p.discardPile.reduce((sum, c) => sum + c.value, 0);
    const bestDiscard = Math.max(...handTied.map(discardTotal));
    const winners = handTied.filter((p) => discardTotal(p) === bestDiscard);
    const reason = winners.length > 1 ? "showdown-tie" : handTied.length > 1 ? "showdown-tiebreak" : "showdown";
    const hands = {};
    for (const p of alivePlayers) if (p.hand[0]) hands[p.id] = p.hand[0];
    finishRound(s, winners.map((p) => p.id), { reason, hands }, rng);
    return;
  }
  advanceTurn(s);
}
function finishRound(s, winnerIds, result, rng = Math.random) {
  s.roundWinners = winnerIds;
  s.roundResult = result;
  for (const id of winnerIds) {
    const p = byId(s, id);
    if (p) {
      p.tokens++;
      p.roundWins++;
    }
  }
  const spyPlayers = s.players.filter((p) => p.inRound && p.discardPile.some((c) => c.kind === "spy"));
  let spyFavorId = null;
  if (spyPlayers.length === 1) {
    spyFavorId = spyPlayers[0].id;
    spyPlayers[0].tokens++;
  }
  s.roundResult.spyFavorId = spyFavorId;
  const reached = winnerIds.filter((id) => (byId(s, id)?.tokens ?? 0) >= s.tokensToWin);
  if (spyFavorId && (byId(s, spyFavorId)?.tokens ?? 0) >= s.tokensToWin && !reached.includes(spyFavorId)) {
    reached.push(spyFavorId);
  }
  s.turn = null;
  s.turnEndsAt = null;
  s.pendingAction = null;
  if (reached.length) {
    s.sessionWinner = reached[0];
    s.phase = "results";
  } else {
    s.phase = "roundEnd";
    s.nextFirstPlayerId = winnerIds.length === 1 ? winnerIds[0] : winnerIds[Math.floor(rng() * winnerIds.length)];
  }
}
function playCard(s, player, cardId, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.inRound) return false;
  if (s.pendingAction) return false;
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  if (!legalPlays(s, player).some((c) => c.id === cardId)) return false;
  player.hand = player.hand.filter((c) => c.id !== cardId);
  player.discardPile.push(card);
  for (const viewerId of Object.keys(s.seenHands)) {
    const seen = s.seenHands[viewerId];
    if (seen.targetId === player.id && seen.card.id === card.id) delete s.seenHands[viewerId];
  }
  s.lastPlay = { by: player.id, card: card.kind, outcome: "none" };
  s.recentPlays = [s.lastPlay, ...s.recentPlays].slice(0, 6);
  switch (card.kind) {
    case "princess":
      knockOut(s, player);
      s.lastPlay.outcome = "princess";
      endTurn(s, rng);
      return true;
    case "spy":
      endTurn(s, rng);
      return true;
    case "countess":
    case "handmaid":
      if (card.kind === "handmaid") player.protected = true;
      endTurn(s, rng);
      return true;
    case "chancellor": {
      const drawn = [];
      for (let i = 0; i < 2; i++) {
        const c = s.deck.pop();
        if (c) drawn.push(c);
      }
      if (!drawn.length) {
        s.lastPlay.outcome = "no-target";
        endTurn(s, rng);
        return true;
      }
      player.hand.push(...drawn);
      s.pendingAction = { type: "chancellor", actorId: player.id, cardId: card.id };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return true;
    }
    default: {
      const type = card.kind;
      const targets = validTargets(s, player, type);
      if (!targets.length) {
        s.lastPlay.outcome = "no-target";
        endTurn(s, rng);
        return true;
      }
      s.pendingAction = { type, actorId: player.id, cardId: card.id };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return true;
    }
  }
}
function chooseTarget(s, player, targetId, guess, rng = Math.random) {
  const pending = s.pendingAction;
  if (!pending || s.phase !== "playing" || pending.actorId !== player.id) return false;
  if (pending.type === "chancellor") return false;
  const target = byId(s, targetId);
  if (!target) return false;
  if (!validTargets(s, player, pending.type).some((p) => p.id === targetId)) return false;
  if (pending.type === "guard") {
    if (!guess || !GUESSABLE.includes(guess)) return false;
  }
  s.pendingAction = null;
  const play = s.lastPlay;
  if (play) {
    play.targetId = targetId;
    if (guess) play.guess = guess;
  }
  switch (pending.type) {
    case "guard": {
      const hit = target.hand[0]?.kind === guess;
      if (play) play.outcome = hit ? "hit" : "miss";
      if (hit) knockOut(s, target);
      break;
    }
    case "priest": {
      if (target.hand[0]) s.seenHands[player.id] = { targetId, card: target.hand[0] };
      if (play) play.outcome = "peek";
      break;
    }
    case "baron": {
      const mine = player.hand[0]?.value ?? -1;
      const theirs = target.hand[0]?.value ?? -1;
      if (mine > theirs) {
        knockOut(s, target);
        if (play) play.outcome = "win";
      } else if (mine < theirs) {
        knockOut(s, player);
        if (play) play.outcome = "lose";
      } else if (play) play.outcome = "tie";
      break;
    }
    case "king": {
      const myHand = player.hand;
      player.hand = target.hand;
      target.hand = myHand;
      clearPeeksOn(s, player.id);
      clearPeeksOn(s, target.id);
      if (play) play.outcome = "trade";
      break;
    }
    case "prince": {
      const discarded = target.hand[0];
      target.hand = [];
      if (discarded) target.discardPile.push(discarded);
      clearPeeksOn(s, target.id);
      if (discarded?.kind === "princess") {
        knockOut(s, target);
        if (play) play.outcome = "princess";
      } else {
        const drawn = s.deck.pop() ?? s.setAside ?? null;
        if (drawn === s.setAside) s.setAside = null;
        if (drawn) target.hand.push(drawn);
        if (play) play.outcome = "redraw";
      }
      break;
    }
  }
  endTurn(s, rng);
  return true;
}
function resolveChancellor(s, player, keepCardId, rng = Math.random) {
  const pending = s.pendingAction;
  if (!pending || pending.type !== "chancellor" || s.phase !== "playing" || pending.actorId !== player.id) return false;
  const keep = player.hand.find((c) => c.id === keepCardId);
  if (!keep) return false;
  const returned = player.hand.filter((c) => c.id !== keepCardId);
  player.hand = [keep];
  s.deck.unshift(...returned);
  for (const viewerId of Object.keys(s.seenHands)) {
    const seen = s.seenHands[viewerId];
    if (seen.targetId === player.id && seen.card.id !== keepCardId) delete s.seenHands[viewerId];
  }
  s.pendingAction = null;
  if (s.lastPlay) s.lastPlay.outcome = "chancellor";
  endTurn(s, rng);
  return true;
}
function cancelPending(s) {
  const pending = s.pendingAction;
  if (!pending) return;
  if (pending.type === "chancellor") {
    const actor = byId(s, pending.actorId);
    if (actor && actor.hand.length > 1) {
      const [first, ...rest] = actor.hand;
      actor.hand = [first];
      s.deck.unshift(...rest);
    }
  }
  s.pendingAction = null;
}
function autoTurn(s, rng = Math.random) {
  if (s.phase !== "playing" || !s.turn) return;
  const me = byId(s, s.turn);
  if (!me) {
    advanceTurn(s);
    return;
  }
  if (s.pendingAction) {
    autoResolvePending(s, rng);
    return;
  }
  const legal = legalPlays(s, me);
  if (!legal.length) {
    advanceTurn(s);
    return;
  }
  const safe = legal.filter((c) => c.kind !== "princess");
  const pool = safe.length ? safe : legal;
  const card = pool[Math.floor(rng() * pool.length)];
  playCard(s, me, card.id, rng);
  if (s.pendingAction) autoResolvePending(s, rng);
}
function autoResolvePending(s, rng = Math.random) {
  const pending = s.pendingAction;
  if (!pending) return;
  const actor = byId(s, pending.actorId);
  if (!actor) {
    s.pendingAction = null;
    advanceTurn(s);
    return;
  }
  if (pending.type === "chancellor") {
    const best = [...actor.hand].sort((a, b) => b.value - a.value)[0];
    if (best) resolveChancellor(s, actor, best.id, rng);
    else {
      s.pendingAction = null;
      endTurn(s, rng);
    }
    return;
  }
  const targets = validTargets(s, actor, pending.type);
  if (!targets.length) {
    s.pendingAction = null;
    endTurn(s, rng);
    return;
  }
  let pool = targets;
  if (pending.type === "prince" && actor.hand.some((c) => c.kind === "princess")) {
    const others = targets.filter((p) => p.id !== actor.id);
    if (others.length) pool = others;
  }
  const target = pool[Math.floor(rng() * pool.length)];
  const guess = pending.type === "guard" ? GUESSABLE[Math.floor(rng() * GUESSABLE.length)] : void 0;
  chooseTarget(s, actor, target.id, guess, rng);
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turn: s.turn,
    turnEndsAt: s.turnEndsAt,
    pendingAction: s.pendingAction ? { type: s.pendingAction.type, actorId: s.pendingAction.actorId } : null,
    deckCount: s.deck.length,
    setAsidePresent: s.setAside !== null,
    faceUpRemoved: s.faceUpRemoved,
    lastPlay: s.lastPlay,
    recentPlays: s.recentPlays,
    roundWinners: s.roundWinners,
    roundResult: s.roundResult,
    tokensToWin: s.tokensToWin,
    sessionWinner: s.sessionWinner,
    /** The actual first player next round (random tied winner, not
     *  roundWinners[0]) — the UI must print this one. */
    nextFirstPlayerId: s.nextFirstPlayerId,
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      handCount: p.hand.length,
      discardPile: p.discardPile,
      protected: p.protected,
      inRound: p.inRound,
      tokens: p.tokens,
      roundWins: p.roundWins
    }))
  };
}
function privateState(s, me) {
  return {
    myHand: me.hand,
    mySeen: s.seenHands[me.id] ?? null
  };
}
export {
  BOT_NAMES,
  CARD_COUNT,
  CARD_VALUE,
  DEFAULT_CONFIG,
  GUESSABLE,
  MAX_PLAYERS,
  MIN_PLAYERS,
  addBot,
  advanceTurn,
  autoTurn,
  beginTurn,
  buildDeck,
  cancelPending,
  chooseTarget,
  createGame,
  knockOut,
  legalPlays,
  playCard,
  privateState,
  publicState,
  removeBot,
  resolveChancellor,
  shuffle,
  startRound,
  tokensFor,
  validTargets
};
