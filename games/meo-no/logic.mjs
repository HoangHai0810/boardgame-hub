// games/meo-no/logic.ts
var CAT_VARIANTS = ["tacocat", "rainbow", "cattermelon", "bikini", "potato"];
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 5;
var TURN_MS = 3e4;
var NOPE_MS = 8e3;
var DECISION_MS = 3e4;
var DEAL_N = 7;
var DEFAULT_CONFIG = { nopeEnabled: true, showCounts: true, timerEnabled: false };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    deck: [],
    discard: [],
    turn: null,
    turnCount: 0,
    turnEndsAt: null,
    debt: 0,
    pendingAction: null,
    pendingExplode: null,
    pendingReinsert: null,
    pendingFavor: null,
    peekShownFor: null,
    peekSeq: 0,
    chat: [],
    feed: [],
    winner: null
  };
}
function buildDeck() {
  const deck = [];
  for (let n = 0; n < 6; n++) deck.push({ id: `defuse-${n}`, kind: "defuse" });
  for (const kind of ["nope", "skip", "shuffle", "peek", "attack", "favor"])
    for (let n = 0; n < 4; n++) deck.push({ id: `${kind}-${n}`, kind });
  for (const v of CAT_VARIANTS)
    for (let n = 0; n < 4; n++) deck.push({ id: `cat-${v}-${n}`, kind: "cat", variant: v });
  return deck;
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
var topDeck = (s) => s.deck.length ? s.deck[s.deck.length - 1] : null;
var topDiscard = (s) => s.discard.length ? s.discard[s.discard.length - 1] : null;
var ekInDeck = (s) => s.deck.filter((c) => c.kind === "exploding").length;
var byId = (s, id) => s.players.find((p) => p.id === id);
var alivePlayers = (s) => s.players.filter((p) => p.alive);
var contenders = (s) => s.players.filter((p) => p.alive && p.connected);
var isAction = (k) => k === "skip" || k === "shuffle" || k === "peek" || k === "attack" || k === "favor";
function feed(s, actorId, kind, targetId, count, extra) {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count, ...extra });
  if (s.feed.length > 30) s.feed = s.feed.slice(-30);
}
var BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh"];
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
    alive: true,
    explodedTurn: null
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
function deal(s, rng = Math.random) {
  const n = s.players.length;
  const deck = shuffle(buildDeck(), rng);
  s.discard = [];
  s.deck = [];
  s.winner = null;
  s.feed = [];
  s.chat = [];
  for (const p of s.players) {
    p.hand = [];
    p.alive = true;
    p.explodedTurn = null;
  }
  for (const p of s.players) {
    const d = deck.findIndex((c) => c.kind === "defuse");
    if (d >= 0) p.hand.push(deck.splice(d, 1)[0]);
  }
  for (let i = 0; i < DEAL_N - 1; i++) for (const p of s.players) {
    const c = deck.pop();
    if (c) p.hand.push(c);
  }
  s.deck = deck;
  for (let i = 0; i < n - 1; i++) s.deck.push({ id: `ek-${i}`, kind: "exploding" });
  shuffle(s.deck, rng);
  s.pendingAction = null;
  s.pendingExplode = null;
  s.pendingReinsert = null;
  s.pendingFavor = null;
  s.peekShownFor = null;
  s.peekSeq = 0;
  s.debt = 0;
  s.turnCount = 1;
  s.turn = n ? s.players[(s.round - 1) % n].id : null;
  s.turnEndsAt = s.config.timerEnabled && s.turn ? Date.now() + TURN_MS : null;
  feed(s, s.turn ?? "", "start");
}
function advanceTurn(s) {
  const curIdx = s.players.findIndex((p) => p.id === s.turn);
  for (let step = 1; step <= s.players.length; step++) {
    const cand = s.players[(curIdx + step) % s.players.length];
    if (cand && cand.alive && cand.connected) {
      s.turn = cand.id;
      s.turnCount++;
      s.debt = 0;
      s.peekShownFor = null;
      s.turnEndsAt = s.config.timerEnabled ? Date.now() + TURN_MS : null;
      return;
    }
  }
  s.turn = null;
}
function nextAlive(s) {
  const curIdx = s.players.findIndex((p) => p.id === s.turn);
  for (let step = 1; step <= s.players.length; step++) {
    const cand = s.players[(curIdx + step) % s.players.length];
    if (cand && cand.alive && cand.connected) return cand;
  }
  return null;
}
function checkRoundEnd(s) {
  if (s.phase !== "playing") return false;
  const live = contenders(s);
  if (live.length === 1) {
    finishRound(s, live[0]);
    return true;
  }
  if (live.length === 0) {
    endRoundNoWinner(s);
    return true;
  }
  return false;
}
function finishRound(s, winner) {
  winner.wins++;
  s.winner = winner.id;
  s.phase = "results";
  s.turn = null;
  s.turnEndsAt = null;
  s.debt = 0;
  s.pendingAction = null;
  s.pendingExplode = null;
  s.pendingReinsert = null;
  s.pendingFavor = null;
  feed(s, winner.id, "win");
}
function endRoundNoWinner(s) {
  s.winner = null;
  s.phase = "results";
  s.turn = null;
  s.turnEndsAt = null;
  s.debt = 0;
  s.pendingAction = null;
  s.pendingExplode = null;
  s.pendingReinsert = null;
  s.pendingFavor = null;
  feed(s, "", "no-winner");
}
function eliminate(s, p) {
  p.alive = false;
  p.explodedTurn = s.turnCount;
  s.discard.push(...p.hand);
  p.hand = [];
  feed(s, p.id, "exploded");
  const live = contenders(s);
  if (live.length === 1) finishRound(s, live[0]);
  else if (live.length === 0) endRoundNoWinner(s);
}
function drawFromDeck(s, rng = Math.random) {
  if (!s.deck.length) {
    if (s.discard.length <= 1) return null;
    const top = s.discard.pop();
    s.deck = shuffle([...s.discard], rng);
    s.discard = [top];
  }
  return s.deck.pop() ?? null;
}
function canPlayCard(s, player, card) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.alive) return false;
  if (s.pendingAction || s.pendingExplode || s.pendingReinsert || s.pendingFavor) return false;
  return isAction(card.kind);
}
function playCard(s, player, cardId, targetId, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.alive) return false;
  if (s.pendingAction || s.pendingExplode || s.pendingReinsert || s.pendingFavor) return false;
  const card = player.hand.find((c) => c.id === cardId);
  if (!card || !isAction(card.kind)) return false;
  if (card.kind === "favor") {
    const target = byId(s, targetId);
    if (!target || target.id === player.id || !target.alive) return false;
    if (!target.hand.length) return false;
  }
  player.hand = player.hand.filter((c) => c.id !== cardId);
  if (s.config.nopeEnabled) {
    s.pendingAction = { cardId, kind: card.kind, actorId: player.id, targetId, nopes: [], passes: [], endsAt: Date.now() + NOPE_MS };
    feed(s, player.id, "play-" + card.kind, targetId);
    return true;
  }
  s.discard.push(card);
  return resolveActionEffect(s, card.kind, player, targetId, rng);
}
function playPair(s, player, cardId1, cardId2, targetId, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.alive) return false;
  if (s.pendingAction || s.pendingExplode || s.pendingReinsert || s.pendingFavor) return false;
  if (cardId1 === cardId2) return false;
  const c1 = player.hand.find((c) => c.id === cardId1);
  const c2 = player.hand.find((c) => c.id === cardId2);
  if (!c1 || !c2) return false;
  if (c1.kind !== "cat" || c2.kind !== "cat" || c1.variant !== c2.variant) return false;
  const target = byId(s, targetId);
  if (!target || target.id === player.id || !target.alive || !target.hand.length) return false;
  player.hand = player.hand.filter((c) => c.id !== cardId1 && c.id !== cardId2);
  s.discard.push(c1, c2);
  const idx = Math.floor(rng() * target.hand.length);
  const [stolen] = target.hand.splice(idx, 1);
  player.hand.push(stolen);
  feed(s, player.id, "steal", target.id, void 0, { cardKind: stolen.kind, variant: stolen.variant });
  return true;
}
function resolveActionEffect(s, kind, actor, targetId, rng = Math.random) {
  switch (kind) {
    case "skip": {
      if (s.debt > 0) {
        s.debt--;
        feed(s, actor.id, "skip-debt");
        if (s.debt === 0) advanceTurn(s);
      } else {
        feed(s, actor.id, "skip");
        advanceTurn(s);
      }
      return true;
    }
    case "shuffle": {
      shuffle(s.deck, rng);
      feed(s, actor.id, "shuffle");
      return true;
    }
    case "peek": {
      s.peekShownFor = actor.id;
      s.peekSeq++;
      feed(s, actor.id, "peek");
      return true;
    }
    case "attack": {
      const owed = s.debt + 2;
      const victim = nextAlive(s);
      feed(s, actor.id, "attack", victim?.id);
      advanceTurn(s);
      s.debt = owed;
      if (s.config.timerEnabled) s.turnEndsAt = Date.now() + TURN_MS;
      return true;
    }
    case "favor": {
      const target = byId(s, targetId);
      if (!target) return false;
      if (!target.hand.length) {
        feed(s, actor.id, "favor-empty", target.id);
        return true;
      }
      s.pendingFavor = { fromId: actor.id, targetId: target.id };
      feed(s, actor.id, "favor", target.id);
      return true;
    }
  }
}
function resolvePendingAction(s, rng = Math.random) {
  const pa = s.pendingAction;
  if (!pa) return;
  s.pendingAction = null;
  const card = { id: pa.cardId, kind: pa.kind };
  s.discard.push(card);
  if (pa.nopes.length % 2 === 1) {
    feed(s, pa.nopes[pa.nopes.length - 1], "nope-block", pa.actorId);
    return;
  }
  const actor = byId(s, pa.actorId);
  if (!actor || !actor.alive) return;
  resolveActionEffect(s, pa.kind, actor, pa.targetId, rng);
}
function playNope(s, player) {
  const pa = s.pendingAction;
  if (!pa || s.phase !== "playing" || !player.alive) return false;
  if (pa.nopes.length === 0 && player.id === pa.actorId) return false;
  if (pa.nopes.length > 0 && player.id === pa.nopes[pa.nopes.length - 1]) return false;
  if (pa.passes.includes(player.id)) return false;
  const idx = player.hand.findIndex((c) => c.kind === "nope");
  if (idx < 0) return false;
  const [nope] = player.hand.splice(idx, 1);
  s.discard.push(nope);
  pa.nopes.push(player.id);
  pa.passes = [];
  pa.endsAt = Date.now() + NOPE_MS;
  feed(s, player.id, "nope", pa.actorId);
  return true;
}
function passNope(s, player) {
  const pa = s.pendingAction;
  if (!pa || s.phase !== "playing" || !player.alive) return false;
  if (pa.passes.includes(player.id)) return false;
  pa.passes.push(player.id);
  return true;
}
function nopePassProgress(s) {
  const pa = s.pendingAction;
  if (!pa) return { passed: 0, needed: 0 };
  const barred = pa.nopes.length === 0 ? pa.actorId : pa.nopes[pa.nopes.length - 1];
  let needed = 0;
  let passed = 0;
  for (const p of s.players) {
    if (!p.alive || p.id === barred) continue;
    if (!p.hand.some((c) => c.kind === "nope")) continue;
    if (!p.connected) continue;
    needed++;
    if (pa.passes.includes(p.id)) passed++;
  }
  return { passed, needed };
}
function canResolveNopeEarly(s) {
  if (!s.pendingAction) return false;
  const { passed, needed } = nopePassProgress(s);
  return passed >= needed;
}
function drawCard(s, player, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.alive) return null;
  if (s.pendingAction || s.pendingExplode || s.pendingReinsert || s.pendingFavor) return null;
  const card = drawFromDeck(s, rng);
  if (!card) return null;
  if (card.kind === "exploding") {
    const hasDefuse = player.hand.some((c) => c.kind === "defuse");
    if (hasDefuse) {
      s.pendingExplode = { playerId: player.id, hasDefuse: true };
      feed(s, player.id, "drew-ek");
      return card;
    }
    feed(s, player.id, "drew-ek");
    eliminate(s, player);
    if (s.phase === "playing") advanceTurn(s);
    return card;
  }
  player.hand.push(card);
  feed(s, player.id, "draw");
  if (s.debt > 0) {
    s.debt--;
    if (s.debt === 0) advanceTurn(s);
    else if (s.config.timerEnabled) s.turnEndsAt = Date.now() + TURN_MS;
  } else {
    advanceTurn(s);
  }
  return card;
}
function defuse(s, player) {
  if (!s.pendingExplode || s.pendingExplode.playerId !== player.id) return false;
  const idx = player.hand.findIndex((c) => c.kind === "defuse");
  if (idx < 0) return false;
  const [d] = player.hand.splice(idx, 1);
  s.discard.push(d);
  s.pendingExplode = null;
  s.pendingReinsert = player.id;
  feed(s, player.id, "defuse");
  return true;
}
function reinsertPositions(s) {
  const n = s.deck.length;
  const mid = Math.max(1, Math.ceil(n / 2));
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const push = (pos, label) => {
    if (pos < 1 || pos > n + 1 || seen.has(pos)) return;
    seen.add(pos);
    out.push({ pos, label });
  };
  push(1, "Tr\xEAn c\xF9ng");
  push(2, "L\xE1 th\u1EE9 2");
  push(3, "L\xE1 th\u1EE9 3");
  push(mid, "Gi\u1EEFa ch\u1ED3ng");
  push(n + 1, "D\u01B0\u1EDBi \u0111\xE1y");
  return out;
}
function reinsert(s, player, pos) {
  if (s.pendingReinsert !== player.id) return false;
  const options = reinsertPositions(s).map((o) => o.pos);
  if (!options.includes(pos)) return false;
  const idx = s.deck.length - pos + 1;
  s.deck.splice(idx, 0, { id: `ek-back-${Date.now()}`, kind: "exploding" });
  s.pendingReinsert = null;
  feed(s, player.id, "reinsert");
  if (s.debt > 0) {
    s.debt--;
    if (s.debt === 0) advanceTurn(s);
    else if (s.config.timerEnabled) s.turnEndsAt = Date.now() + TURN_MS;
  } else {
    advanceTurn(s);
  }
  return true;
}
function giveFavorCard(s, player, cardId) {
  if (!s.pendingFavor || s.pendingFavor.targetId !== player.id) return false;
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  const from = byId(s, s.pendingFavor.fromId);
  player.hand = player.hand.filter((c) => c.id !== cardId);
  if (from && from.alive) from.hand.push(card);
  feed(s, player.id, "favor-give", s.pendingFavor.fromId);
  s.pendingFavor = null;
  return true;
}
function autoTurn(s, rng = Math.random) {
  if (s.phase !== "playing" || !s.turn) return;
  if (s.pendingAction) {
    resolvePendingAction(s, rng);
    return;
  }
  const me = byId(s, s.turn);
  if (!me) {
    advanceTurn(s);
    return;
  }
  if (s.pendingExplode?.playerId === me.id) {
    autoResolvePending(s, rng);
    return;
  }
  if (s.pendingReinsert === me.id) {
    autoResolvePending(s, rng);
    return;
  }
  if (s.pendingFavor && s.pendingFavor.targetId === me.id) {
    autoResolvePending(s, rng);
    return;
  }
  drawCard(s, me, rng);
}
function autoResolvePending(s, rng = Math.random) {
  if (s.pendingExplode) {
    const p = byId(s, s.pendingExplode.playerId);
    if (p && defuse(s, p)) {
      const opts = reinsertPositions(s);
      const mid = opts.find((o) => o.label === "Gi\u1EEFa ch\u1ED3ng") ?? opts[opts.length - 1];
      if (mid) reinsert(s, p, mid.pos);
    }
    return;
  }
  if (s.pendingReinsert) {
    const p = byId(s, s.pendingReinsert);
    if (p) {
      const opts = reinsertPositions(s);
      const mid = opts.find((o) => o.label === "Gi\u1EEFa ch\u1ED3ng") ?? opts[opts.length - 1];
      if (mid) reinsert(s, p, mid.pos);
    }
    return;
  }
  if (s.pendingFavor) {
    const t = byId(s, s.pendingFavor.targetId);
    if (t && t.hand.length) {
      const c = t.hand[Math.floor(rng() * t.hand.length)];
      giveFavorCard(s, t, c.id);
    } else {
      s.pendingFavor = null;
    }
  }
}
function publicState(s) {
  const nope = s.pendingAction ? nopePassProgress(s) : null;
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turn: s.turn,
    turnCount: s.turnCount,
    turnEndsAt: s.turnEndsAt,
    debt: s.debt,
    deckCount: s.deck.length,
    ekInDeck: ekInDeck(s),
    topCard: topDiscard(s),
    discardCount: s.discard.length,
    // The Nope window is public (everyone sees the countdown + who noped),
    // but the held card's identity stays hidden until it resolves.
    pendingAction: s.pendingAction ? {
      kind: s.pendingAction.kind,
      actorId: s.pendingAction.actorId,
      targetId: s.pendingAction.targetId,
      nopes: s.pendingAction.nopes.length,
      lastNoper: s.pendingAction.nopes[s.pendingAction.nopes.length - 1] ?? null,
      endsAt: s.pendingAction.endsAt,
      passed: nope?.passed ?? 0,
      passNeeded: nope?.needed ?? 0
    } : null,
    pendingExplode: s.pendingExplode ? { playerId: s.pendingExplode.playerId } : null,
    pendingReinsert: s.pendingReinsert,
    pendingFavor: s.pendingFavor,
    peekShownFor: s.peekShownFor,
    peekSeq: s.peekSeq,
    feed: s.feed.slice(-20),
    winner: s.winner,
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      handCount: s.config.showCounts ? p.hand.length : null,
      alive: p.alive,
      explodedTurn: p.explodedTurn,
      wins: p.wins
    }))
  };
}
function privateState(s, me) {
  const peek = s.peekShownFor === me.id ? [...s.deck].slice(-3).reverse() : null;
  return {
    myHand: me.hand,
    hasDefuse: s.pendingExplode?.playerId === me.id ? s.pendingExplode.hasDefuse : null,
    reinsertOptions: s.pendingReinsert === me.id ? reinsertPositions(s) : null,
    peekCards: peek,
    favorGive: s.pendingFavor?.targetId === me.id
  };
}
export {
  BOT_NAMES,
  CAT_VARIANTS,
  DEAL_N,
  DECISION_MS,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NOPE_MS,
  TURN_MS,
  addBot,
  advanceTurn,
  alivePlayers,
  autoResolvePending,
  autoTurn,
  buildDeck,
  canPlayCard,
  canResolveNopeEarly,
  checkRoundEnd,
  contenders,
  createGame,
  deal,
  defuse,
  drawCard,
  ekInDeck,
  giveFavorCard,
  nextAlive,
  nopePassProgress,
  passNope,
  playCard,
  playNope,
  playPair,
  privateState,
  publicState,
  reinsert,
  reinsertPositions,
  removeBot,
  resolvePendingAction,
  shuffle,
  topDeck,
  topDiscard
};
