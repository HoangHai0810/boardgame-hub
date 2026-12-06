// games/coup/logic.ts
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 6;
var COUP_COST = 7;
var ASSASSIN_COST = 3;
var MUST_COUP_AT = 10;
var CHARS = ["duke", "assassin", "captain", "ambassador", "contessa"];
var CHAR_COUNT = {
  duke: 3,
  assassin: 3,
  captain: 3,
  ambassador: 3,
  contessa: 3
};
var ACTION_CHAR = {
  tax: "duke",
  assassinate: "assassin",
  steal: "captain",
  exchange: "ambassador"
};
var BLOCK_CHARS = {
  "foreign-aid": ["duke"],
  assassinate: ["contessa"],
  steal: ["captain", "ambassador"]
};
var NEEDS_TARGET = ["coup", "assassinate", "steal"];
var DEFAULT_CONFIG = { turnSeconds: 60 };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    config: { ...DEFAULT_CONFIG },
    players: [],
    court: [],
    turn: null,
    turnEndsAt: null,
    pending: null,
    feed: [],
    winner: null,
    eliminationOrder: [],
    chat: [],
    stats: {},
    round: 0,
    _pendingBluff: false
  };
}
function buildDeck() {
  const deck = [];
  for (const kind of CHARS) {
    for (let n = 0; n < CHAR_COUNT[kind]; n++) deck.push({ id: `${kind}-${n}`, kind });
  }
  return deck;
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
var byId = (s, id) => s.players.find((p) => p.id === id);
var alivePlayers = (s) => s.players.filter((p) => !p.eliminated);
var isAlive = (p) => !!p && !p.eliminated;
var BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh", "Ng\u1ECDc", "Ph\xFAc", "Qu\xE2n", "Trang"];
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
    revealed: [],
    coins: 0,
    eliminated: false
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
function pushFeed(s, e) {
  s.feed = [e, ...s.feed].slice(0, 128);
}
function legalActions(s, player) {
  if (player.eliminated || s.phase !== "playing") return [];
  if (player.coins >= MUST_COUP_AT) return ["coup"];
  const acts = ["income", "foreign-aid", "tax", "steal", "exchange"];
  if (player.coins >= ASSASSIN_COST) acts.push("assassinate");
  if (player.coins >= COUP_COST) acts.push("coup");
  return acts;
}
function isChallengeable(a) {
  return !!a.char;
}
function isBlockable(a) {
  return !!BLOCK_CHARS[a.kind];
}
function canBlock(s, player, a) {
  if (!isBlockable(a) || !isAlive(player) || player.id === a.actorId) return false;
  if (a.kind === "foreign-aid") return true;
  return player.id === a.targetId;
}
function canChallenge(s, player, a) {
  return isChallengeable(a) && isAlive(player) && player.id !== a.actorId;
}
function startGame(s, rng = Math.random) {
  s.court = shuffle(buildDeck(), rng);
  for (const p of s.players) {
    p.hand = [];
    p.revealed = [];
    p.coins = 2;
    p.eliminated = false;
    for (let i = 0; i < 2; i++) {
      const c = s.court.pop();
      if (c) p.hand.push(c);
    }
  }
  s.feed = [];
  s.winner = null;
  s.eliminationOrder = [];
  s.pending = null;
  s.stats = {};
  for (const p of s.players) s.stats[p.id] = { actions: 0, challengeWins: 0, bluffs: 0 };
  s.round += 1;
  s._pendingBluff = false;
  s.phase = "playing";
  const first = s.players[Math.floor(rng() * s.players.length)];
  if (s.players.length === 2 && first) first.coins = 1;
  beginTurn(s, first);
}
function beginTurn(s, player) {
  s.turn = player.id;
  s.pending = null;
  s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
}
function advanceTurn(s) {
  const order = alivePlayers(s).filter((p) => p.connected);
  if (!order.length) {
    s.turn = null;
    s.turnEndsAt = null;
    return;
  }
  const seatIdx = s.players.findIndex((p) => p.id === s.turn);
  if (seatIdx < 0) {
    beginTurn(s, order[0]);
    return;
  }
  for (let step = 1; step <= s.players.length; step++) {
    const cand = s.players[(seatIdx + step) % s.players.length];
    if (order.includes(cand)) {
      beginTurn(s, cand);
      return;
    }
  }
  beginTurn(s, order[0]);
}
function endIfWon(s) {
  const alive = alivePlayers(s);
  if (alive.length === 1) {
    s.winner = alive[0].id;
    s.phase = "results";
    s.turn = null;
    s.turnEndsAt = null;
    s.pending = null;
    pushFeed(s, { kind: "win", by: alive[0].id });
    return true;
  }
  return false;
}
function revealInfluence(s, player, cardId) {
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  player.hand = player.hand.filter((c) => c.id !== cardId);
  player.revealed.push(card);
  pushFeed(s, { kind: "lose", by: player.id, card: card.kind });
  if (!player.hand.length) {
    player.eliminated = true;
    player.coins = 0;
    s.eliminationOrder.push(player.id);
    pushFeed(s, { kind: "eliminated", by: player.id });
  }
  return endIfWon(s);
}
function loseInfluence(s, player, after, rng = Math.random) {
  if (!isAlive(player)) {
    runAfter(s, after, rng);
    return;
  }
  if (player.hand.length > 1) {
    if (!player.connected) {
      const ended = revealInfluence(s, player, player.hand[0].id);
      if (!ended) runAfter(s, after, rng);
      return;
    }
    s.pending = { stage: "chooseLose", playerId: player.id, after };
    s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
    return;
  }
  if (player.hand.length === 1) {
    const ended = revealInfluence(s, player, player.hand[0].id);
    if (!ended) runAfter(s, after, rng);
    return;
  }
  runAfter(s, after, rng);
}
function runAfter(s, after, rng = Math.random) {
  if (s.phase !== "playing") return;
  switch (after.type) {
    case "failAction": {
      s._pendingBluff = false;
      const actor = byId(s, after.action.actorId);
      if (actor && after.action.costPaid > 0) actor.coins += after.action.costPaid;
      endTurn(s);
      break;
    }
    case "toBlockWindow": {
      const blockers = eligibleBlockers(s, after.action);
      if (!blockers.length) {
        resolveAction(s, after.action, rng);
        break;
      }
      s.pending = { stage: "blockWindow", action: after.action, passed: [] };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      break;
    }
    case "resolveAction":
      resolveAction(s, after.action, rng);
      break;
    case "blockStands":
      s._pendingBluff = false;
      endTurn(s);
      break;
    case "endTurn":
      endTurn(s);
      break;
  }
}
function endTurn(s) {
  if (s.phase !== "playing") return;
  s._pendingBluff = false;
  if (endIfWon(s)) return;
  advanceTurn(s);
}
function replaceShownCard(s, player, kind, rng = Math.random) {
  const shown = player.hand.find((c) => c.kind === kind);
  if (!shown) return;
  player.hand = player.hand.filter((c) => c.id !== shown.id);
  s.court.push(shown);
  shuffle(s.court, rng);
  const drawn = s.court.pop();
  if (drawn) player.hand.push(drawn);
}
function declareAction(s, player, kind, targetId, rng = Math.random) {
  if (s.phase !== "playing" || s.pending !== null || s.turn !== player.id) return false;
  if (!isAlive(player)) return false;
  if (!legalActions(s, player).includes(kind)) return false;
  const target = targetId ? byId(s, targetId) : void 0;
  if (NEEDS_TARGET.includes(kind)) {
    if (!target || !isAlive(target) || target.id === player.id) return false;
  }
  const cost = kind === "coup" ? COUP_COST : kind === "assassinate" ? ASSASSIN_COST : 0;
  if (player.coins < cost) return false;
  player.coins -= cost;
  const action = {
    kind,
    actorId: player.id,
    targetId: target?.id,
    char: ACTION_CHAR[kind],
    costPaid: cost
  };
  const st = s.stats[player.id] ?? (s.stats[player.id] = { actions: 0, challengeWins: 0, bluffs: 0 });
  st.actions += 1;
  s._pendingBluff = !!action.char && !player.hand.some((c) => c.kind === action.char);
  pushFeed(s, { kind: "action", by: player.id, targetId: target?.id, action: kind, char: action.char });
  switch (kind) {
    case "income":
      player.coins += 1;
      endTurn(s);
      return true;
    case "coup": {
      const t = target;
      loseInfluence(s, t, { type: "endTurn" }, rng);
      return true;
    }
    default:
      s.pending = { stage: "respond", action, passed: [] };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return true;
  }
}
function eligibleResponders(s, action) {
  return alivePlayers(s).filter((p) => p.id !== action.actorId);
}
function eligibleBlockers(s, action) {
  if (action.kind === "foreign-aid") return eligibleResponders(s, action);
  return alivePlayers(s).filter((p) => p.id === action.targetId);
}
function eligibleBlockChallengers(s, blockerId) {
  return alivePlayers(s).filter((p) => p.id !== blockerId);
}
function respond(s, player, move, blockChar, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "respond" || s.phase !== "playing") return false;
  if (!isAlive(player) || player.id === pending.action.actorId) return false;
  if (pending.passed.includes(player.id)) return false;
  const action = pending.action;
  if (move === "pass") {
    pending.passed.push(player.id);
    if (eligibleResponders(s, action).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      resolveAction(s, action, rng);
    }
    return true;
  }
  if (move === "challenge") {
    if (!canChallenge(s, player, action)) return false;
    const actor = byId(s, action.actorId);
    const claimed = action.char;
    s.pending = null;
    if (actor.hand.some((c) => c.kind === claimed)) {
      replaceShownCard(s, actor, claimed, rng);
      pushFeed(s, { kind: "challenge-win", by: player.id, targetId: actor.id, char: claimed, action: action.kind });
      loseInfluence(s, player, isBlockable(action) ? { type: "toBlockWindow", action } : { type: "resolveAction", action }, rng);
    } else {
      const cst = s.stats[player.id] ?? (s.stats[player.id] = { actions: 0, challengeWins: 0, bluffs: 0 });
      cst.challengeWins += 1;
      pushFeed(s, { kind: "challenge-fail", by: player.id, targetId: actor.id, char: claimed, action: action.kind });
      loseInfluence(s, actor, { type: "failAction", action }, rng);
    }
    return true;
  }
  if (move === "block") {
    if (!blockChar || !(BLOCK_CHARS[action.kind] ?? []).includes(blockChar)) return false;
    if (!canBlock(s, player, action)) return false;
    pushFeed(s, { kind: "block", by: player.id, targetId: action.actorId, action: action.kind, char: blockChar });
    s.pending = { stage: "blockRespond", action, blockerId: player.id, blockChar, passed: [] };
    s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
    return true;
  }
  return false;
}
function respondBlockWindow(s, player, move, blockChar, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "blockWindow" || s.phase !== "playing") return false;
  if (!isAlive(player) || player.id === pending.action.actorId) return false;
  if (pending.passed.includes(player.id)) return false;
  const action = pending.action;
  if (move === "pass") {
    pending.passed.push(player.id);
    if (eligibleBlockers(s, action).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      resolveAction(s, action, rng);
    }
    return true;
  }
  if (move === "block") {
    if (!blockChar || !(BLOCK_CHARS[action.kind] ?? []).includes(blockChar)) return false;
    if (!canBlock(s, player, action)) return false;
    pushFeed(s, { kind: "block", by: player.id, targetId: action.actorId, action: action.kind, char: blockChar });
    s.pending = { stage: "blockRespond", action, blockerId: player.id, blockChar, passed: [] };
    s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
    return true;
  }
  return false;
}
function respondBlock(s, player, move, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "blockRespond" || s.phase !== "playing") return false;
  if (!isAlive(player) || player.id === pending.blockerId) return false;
  if (pending.passed.includes(player.id)) return false;
  const { action, blockerId, blockChar } = pending;
  const blocker = byId(s, blockerId);
  if (move === "pass") {
    pending.passed.push(player.id);
    if (eligibleBlockChallengers(s, blockerId).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      endTurn(s);
    }
    return true;
  }
  if (move === "challenge") {
    s.pending = null;
    if (blocker.hand.some((c) => c.kind === blockChar)) {
      replaceShownCard(s, blocker, blockChar, rng);
      pushFeed(s, { kind: "block-challenge-win", by: player.id, targetId: blockerId, char: blockChar, action: action.kind });
      loseInfluence(s, player, { type: "blockStands", action }, rng);
    } else {
      const cst = s.stats[player.id] ?? (s.stats[player.id] = { actions: 0, challengeWins: 0, bluffs: 0 });
      cst.challengeWins += 1;
      pushFeed(s, { kind: "block-challenge-fail", by: player.id, targetId: blockerId, char: blockChar, action: action.kind });
      loseInfluence(s, blocker, { type: "resolveAction", action }, rng);
    }
    return true;
  }
  return false;
}
function resolveAction(s, action, rng = Math.random) {
  if (s.phase !== "playing") return;
  s.pending = null;
  const actor = byId(s, action.actorId);
  if (s._pendingBluff && actor) {
    const st = s.stats[actor.id] ?? (s.stats[actor.id] = { actions: 0, challengeWins: 0, bluffs: 0 });
    st.bluffs += 1;
  }
  s._pendingBluff = false;
  if (!actor || !isAlive(actor)) {
    endTurn(s);
    return;
  }
  const target = action.targetId ? byId(s, action.targetId) : void 0;
  switch (action.kind) {
    case "foreign-aid":
      actor.coins += 2;
      endTurn(s);
      return;
    case "tax":
      actor.coins += 3;
      endTurn(s);
      return;
    case "assassinate": {
      if (!target || !isAlive(target)) {
        endTurn(s);
        return;
      }
      loseInfluence(s, target, { type: "endTurn" }, rng);
      return;
    }
    case "steal": {
      if (!target || !isAlive(target)) {
        endTurn(s);
        return;
      }
      const n = Math.min(2, target.coins);
      target.coins -= n;
      actor.coins += n;
      endTurn(s);
      return;
    }
    case "exchange": {
      const drawn = [];
      for (let i = 0; i < 2; i++) {
        const c = s.court.pop();
        if (c) drawn.push(c);
      }
      if (!drawn.length) {
        endTurn(s);
        return;
      }
      actor.hand.push(...drawn);
      const keepCount = actor.hand.length - drawn.length;
      s.pending = { stage: "exchange", actorId: actor.id, keepCount, drawnCount: drawn.length };
      if (!actor.connected) {
        const keep = actor.hand.slice(0, keepCount).map((c) => c.id);
        chooseExchange(s, actor, keep, rng);
        return;
      }
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return;
    }
    default:
      endTurn(s);
      return;
  }
}
function chooseLose(s, player, cardId, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "chooseLose" || s.phase !== "playing") return false;
  if (pending.playerId !== player.id) return false;
  if (!player.hand.some((c) => c.id === cardId)) return false;
  const after = pending.after;
  s.pending = null;
  const ended = revealInfluence(s, player, cardId);
  if (!ended) runAfter(s, after, rng);
  return true;
}
function chooseExchange(s, player, keepCardIds, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "exchange" || s.phase !== "playing") return false;
  if (pending.actorId !== player.id) return false;
  if (keepCardIds.length !== pending.keepCount) return false;
  const keep = new Set(keepCardIds);
  if (keepCardIds.some((id) => !player.hand.some((c) => c.id === id))) return false;
  const kept = player.hand.filter((c) => keep.has(c.id));
  const returned = player.hand.filter((c) => !keep.has(c.id));
  const drawnCount = pending.drawnCount ?? 2;
  if (kept.length !== pending.keepCount || returned.length !== drawnCount) return false;
  player.hand = kept;
  s.court.push(...returned);
  shuffle(s.court, rng);
  pushFeed(s, { kind: "exchange", by: player.id });
  s.pending = null;
  endTurn(s);
  return true;
}
function markPassed(s, playerId, rng = Math.random) {
  const pending = s.pending;
  if (!pending || s.phase !== "playing") return;
  if (pending.stage === "respond") {
    if (!pending.passed.includes(playerId)) pending.passed.push(playerId);
    if (eligibleResponders(s, pending.action).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      resolveAction(s, pending.action, rng);
    }
  } else if (pending.stage === "blockWindow") {
    if (!pending.passed.includes(playerId)) pending.passed.push(playerId);
    if (eligibleBlockers(s, pending.action).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      resolveAction(s, pending.action, rng);
    }
  } else if (pending.stage === "blockRespond") {
    if (!pending.passed.includes(playerId)) pending.passed.push(playerId);
    if (eligibleBlockChallengers(s, pending.blockerId).filter((p) => p.connected).every((p) => pending.passed.includes(p.id))) {
      endTurn(s);
    }
  }
}
function autoStep(s, rng = Math.random) {
  if (s.phase !== "playing") return;
  const pending = s.pending;
  if (!pending) {
    const actor = byId(s, s.turn);
    if (!actor || !isAlive(actor)) {
      advanceTurn(s);
      return;
    }
    if (actor.coins >= MUST_COUP_AT) {
      const opponents = alivePlayers(s).filter((p) => p.id !== actor.id);
      opponents.sort((a, b) => b.coins - a.coins);
      if (opponents.length) declareAction(s, actor, "coup", opponents[0].id, rng);
      else endTurn(s);
    } else {
      declareAction(s, actor, "income", void 0, rng);
    }
    return;
  }
  switch (pending.stage) {
    case "respond": {
      for (const p of eligibleResponders(s, pending.action)) {
        if (!pending.passed.includes(p.id)) pending.passed.push(p.id);
      }
      resolveAction(s, pending.action, rng);
      return;
    }
    case "blockWindow": {
      for (const p of eligibleBlockers(s, pending.action)) {
        if (!pending.passed.includes(p.id)) pending.passed.push(p.id);
      }
      resolveAction(s, pending.action, rng);
      return;
    }
    case "blockRespond": {
      endTurn(s);
      return;
    }
    case "chooseLose": {
      const p = byId(s, pending.playerId);
      if (p && p.hand.length) chooseLose(s, p, p.hand[0].id, rng);
      return;
    }
    case "exchange": {
      const p = byId(s, pending.actorId);
      if (!p) {
        s.pending = null;
        endTurn(s);
        return;
      }
      const keep = p.hand.slice(0, pending.keepCount).map((c) => c.id);
      chooseExchange(s, p, keep, rng);
      return;
    }
  }
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    config: s.config,
    turn: s.turn,
    turnEndsAt: s.turnEndsAt,
    pending: s.pending,
    courtCount: s.court.length,
    feed: s.feed.slice(0, 8),
    winner: s.winner,
    eliminationOrder: s.eliminationOrder,
    chat: s.chat,
    round: s.round,
    // Stats only at results: the bluff count would leak live claims.
    stats: s.phase === "results" ? s.stats : null,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      handCount: p.hand.length,
      revealed: p.revealed,
      coins: p.coins,
      eliminated: p.eliminated
    }))
  };
}
function privateState(s, me) {
  return { myHand: me.hand };
}
export {
  ACTION_CHAR,
  ASSASSIN_COST,
  BLOCK_CHARS,
  BOT_NAMES,
  CHARS,
  CHAR_COUNT,
  COUP_COST,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  MUST_COUP_AT,
  NEEDS_TARGET,
  addBot,
  advanceTurn,
  autoStep,
  buildDeck,
  canBlock,
  canChallenge,
  chooseExchange,
  chooseLose,
  createGame,
  declareAction,
  isBlockable,
  isChallengeable,
  legalActions,
  markPassed,
  privateState,
  publicState,
  removeBot,
  resolveAction,
  respond,
  respondBlock,
  respondBlockWindow,
  shuffle,
  startGame
};
