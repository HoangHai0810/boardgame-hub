// games/saboteur/logic.ts
var MIN_PLAYERS = 3;
var MAX_PLAYERS = 10;
var ROUNDS = 3;
var TURN_SECONDS_OPTIONS = [45, 60, 90];
var DEFAULT_CONFIG = { turnSeconds: 60 };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    deck: [],
    discard: [],
    board: {},
    goldDeck: [],
    turn: null,
    turnEndsAt: null,
    roundWinner: null,
    goldPick: null,
    pickEndsAt: null,
    lastRound: null,
    winners: null,
    chat: [],
    feed: [],
    seenGoals: {}
  };
}
var keyOf = (x, y) => `${x},${y}`;
var opp = (s) => s === "top" ? "bottom" : s === "bottom" ? "top" : s === "left" ? "right" : "left";
var rot180 = (edges) => edges.map(opp);
var step = (x, y, s) => s === "top" ? [x, y + 1] : s === "right" ? [x + 1, y] : s === "bottom" ? [x, y - 1] : [x - 1, y];
var SIDES = ["top", "right", "bottom", "left"];
function effEdges(c) {
  if (c.kind === "start") return [...SIDES];
  if (c.kind === "goal") {
    if (c.faceDown) return [];
    const e2 = c.goalEdges ?? [];
    return c.rotated ? rot180(e2) : [...e2];
  }
  const e = c.card?.edges ?? [];
  return c.rotated ? rot180(e) : [...e];
}
var effCardEdges = (card, rotated) => rotated ? rot180(card.edges) : [...card.edges];
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function buildPathCards() {
  const cards = [];
  const add = (path, edges, n) => {
    for (let i = 0; i < n; i++) cards.push({ id: `path-${path}-${edges.join("")}-${i}`, kind: "path", path, edges: [...edges] });
  };
  add("passage", ["right", "left"], 3);
  add("passage", ["top", "bottom"], 4);
  add("passage", ["top", "left"], 4);
  add("passage", ["top", "right"], 5);
  add("passage", ["top", "right", "left"], 5);
  add("passage", ["top", "right", "bottom"], 5);
  add("passage", ["top", "right", "bottom", "left"], 5);
  add("deadend", ["top"], 1);
  add("deadend", ["right"], 1);
  add("deadend", ["top", "right"], 1);
  add("deadend", ["top", "bottom"], 1);
  add("deadend", ["top", "left"], 1);
  add("deadend", ["right", "left"], 1);
  add("deadend", ["top", "right", "bottom"], 1);
  add("deadend", ["top", "right", "left"], 1);
  add("deadend", ["top", "right", "bottom", "left"], 1);
  return cards;
}
function buildActionCards() {
  const cards = [];
  const tools = ["pick", "lamp", "cart"];
  for (const t of tools) for (let i = 0; i < 3; i++) cards.push({ id: `break-${t}-${i}`, kind: "break", tool: t });
  for (const t of tools) for (let i = 0; i < 2; i++) cards.push({ id: `repair-${t}-${i}`, kind: "repair", tool: t, tools: [t] });
  const pairs = [["pick", "lamp"], ["pick", "cart"], ["lamp", "cart"]];
  for (const [a, b] of pairs) cards.push({ id: `repair-${a}-${b}`, kind: "repair", tools: [a, b] });
  for (let i = 0; i < 6; i++) cards.push({ id: `map-${i}`, kind: "map" });
  for (let i = 0; i < 3; i++) cards.push({ id: `rockfall-${i}`, kind: "rockfall" });
  return cards;
}
function buildPlayDeck() {
  return [...buildPathCards(), ...buildActionCards()];
}
function buildGoldDeck() {
  const cards = [];
  for (let i = 0; i < 16; i++) cards.push({ id: `gold1-${i}`, value: 1 });
  for (let i = 0; i < 8; i++) cards.push({ id: `gold2-${i}`, value: 2 });
  for (let i = 0; i < 4; i++) cards.push({ id: `gold3-${i}`, value: 3 });
  return cards;
}
function rolePool(nPlayers) {
  const table = {
    3: [1, 3],
    4: [1, 4],
    5: [2, 4],
    6: [2, 5],
    7: [3, 5],
    8: [3, 6],
    9: [3, 7],
    10: [4, 7]
  };
  const [saboteurs, miners] = table[nPlayers] ?? [1, 3];
  return { saboteurs, miners };
}
function handSize(nPlayers) {
  return nPlayers <= 5 ? 6 : nPlayers <= 7 ? 5 : 4;
}
var nuggets = (p) => p.gold.reduce((a, c) => a + c.value, 0);
var byId = (s, id) => s.players.find((p) => p.id === id);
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
    role: null,
    hand: [],
    broken: [],
    gold: [],
    wins: 0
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
function feed(s, actorId, kind, targetId, count) {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count });
  if (s.feed.length > 128) s.feed = s.feed.slice(-128);
}
var START_POS = [0, 0];
var GOAL_POSITIONS = [[8, 2], [8, 0], [8, -2]];
function startRound(s, rng = Math.random) {
  const n = s.players.length;
  const pool = rolePool(n);
  const roles = shuffle(
    [...Array(pool.saboteurs).fill("saboteur"), ...Array(pool.miners).fill("miner")],
    rng
  );
  s.players.forEach((p, i) => {
    p.role = roles[i];
    p.hand = [];
    p.broken = [];
  });
  s.deck = shuffle(buildPlayDeck(), rng);
  const hs = handSize(n);
  for (let i = 0; i < hs; i++) {
    for (const p of s.players) {
      const c = s.deck.pop();
      if (c) p.hand.push(c);
    }
  }
  const goals = shuffle([
    { isGold: true, edges: [...SIDES] },
    { isGold: false, edges: ["top", "right"] },
    { isGold: false, edges: ["top", "left"] }
  ], rng);
  s.board = { [keyOf(0, 0)]: { x: 0, y: 0, kind: "start" } };
  GOAL_POSITIONS.forEach(([gx, gy], i) => {
    s.board[keyOf(gx, gy)] = {
      x: gx,
      y: gy,
      kind: "goal",
      isGold: goals[i].isGold,
      faceDown: true,
      goalEdges: [...goals[i].edges],
      rotated: false
    };
  });
  s.discard = [];
  s.roundWinner = null;
  s.goldPick = null;
  s.pickEndsAt = null;
  s.turn = s.players[Math.floor(rng() * s.players.length)]?.id ?? null;
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1e3 : null;
  s.phase = "playing";
  feed(s, "", "round-start", void 0, s.round);
}
function startGame(s, rng = Math.random) {
  s.goldDeck = shuffle(buildGoldDeck(), rng);
  s.round = 1;
  s.lastRound = null;
  s.winners = null;
  for (const p of s.players) p.gold = [];
  feed(s, "", "start");
  startRound(s, rng);
}
function cellEdges(c) {
  if (c.kind === "start") return [...SIDES];
  if (c.kind === "goal") return c.faceDown ? [] : [...c.edges ?? []];
  return [...c.edges ?? []];
}
function availableCellsOnBoard(cells) {
  const byKey = new Map(cells.map((c) => [keyOf(c.x, c.y), c]));
  const visited = /* @__PURE__ */ new Set();
  const avail = [];
  const walk = (x, y) => {
    const k = keyOf(x, y);
    if (visited.has(k)) return;
    visited.add(k);
    const cell = byKey.get(k);
    if (!cell) {
      avail.push({ x, y });
      return;
    }
    if (cell.kind === "goal" && cell.faceDown) return;
    if (cell.kind === "tunnel" && cell.path === "deadend") return;
    for (const e of cellEdges(cell)) {
      const [nx, ny] = step(x, y, e);
      const nk = keyOf(nx, ny);
      const ncell = byKey.get(nk);
      if (!ncell) {
        if (!visited.has(nk)) {
          visited.add(nk);
          avail.push({ x: nx, y: ny });
        }
      } else if (cellEdges(ncell).includes(opp(e))) {
        walk(nx, ny);
      }
    }
  };
  walk(START_POS[0], START_POS[1]);
  return avail;
}
function canPlaceOnBoard(cells, card, x, y, rotated) {
  const byKey = new Map(cells.map((c) => [keyOf(c.x, c.y), c]));
  if (byKey.has(keyOf(x, y))) return false;
  if (!availableCellsOnBoard(cells).some((c) => c.x === x && c.y === y)) return false;
  const edges = effCardEdges(card, rotated);
  for (const side of SIDES) {
    const [nx, ny] = step(x, y, side);
    const n = byKey.get(keyOf(nx, ny));
    if (!n) continue;
    if (n.kind === "goal" && n.faceDown) continue;
    const mine = edges.includes(side);
    const theirs = cellEdges(n).includes(opp(side));
    if (mine !== theirs) return false;
  }
  return true;
}
function legalCellsOnBoard(cells, card, rotated) {
  return availableCellsOnBoard(cells).filter((c) => canPlaceOnBoard(cells, card, c.x, c.y, rotated));
}
function availableCells(s) {
  return availableCellsOnBoard(publicBoard(s));
}
function canPlaceAt(s, card, x, y, rotated) {
  return canPlaceOnBoard(publicBoard(s), card, x, y, rotated);
}
function legalCellsForCard(s, card, rotated) {
  return legalCellsOnBoard(publicBoard(s), card, rotated);
}
function drawUp(s, p) {
  const c = s.deck.pop();
  if (c) p.hand.push(c);
}
function nextTurnPlayer(s) {
  const n = s.players.length;
  if (!n) return void 0;
  const cur = s.players.findIndex((p) => p.id === s.turn);
  for (let i = 1; i <= n; i++) {
    const p = s.players[(cur + i) % n];
    if (p.hand.length > 0) return p;
  }
  return void 0;
}
function armTurn(s) {
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1e3 : null;
}
function afterPlay(s, player, rng) {
  drawUp(s, player);
  if (s.deck.length === 0 && s.players.every((p) => p.hand.length === 0)) {
    endRoundSaboteurs(s, rng);
    return;
  }
  const next = nextTurnPlayer(s);
  if (!next) {
    endRoundSaboteurs(s, rng);
    return;
  }
  s.turn = next.id;
  armTurn(s);
}
function canPlayPath(s, player) {
  return s.phase === "playing" && s.turn === player.id && player.broken.length === 0;
}
function playPath(s, player, cardId, x, y, rotated, rng = Math.random) {
  if (!canPlayPath(s, player)) return false;
  const idx = player.hand.findIndex((c) => c.id === cardId && c.kind === "path");
  if (idx < 0) return false;
  const card = player.hand[idx];
  if (!canPlaceAt(s, card, x, y, rotated)) return false;
  player.hand.splice(idx, 1);
  s.board[keyOf(x, y)] = { x, y, kind: "tunnel", card, rotated };
  feed(s, player.id, "place-path", keyOf(x, y));
  let goldFound = false;
  if (card.path === "passage") {
    const edges = effCardEdges(card, rotated);
    for (const side of SIDES) {
      if (!edges.includes(side)) continue;
      const [gx, gy] = step(x, y, side);
      const g = s.board[keyOf(gx, gy)];
      if (!g || g.kind !== "goal" || !g.faceDown) continue;
      g.faceDown = false;
      if (!effEdges(g).includes(opp(side))) g.rotated = true;
      feed(s, player.id, g.isGold ? "goal-gold" : "goal-rock", keyOf(gx, gy));
      if (g.isGold) goldFound = true;
    }
  }
  if (goldFound) {
    endRoundMiners(s, player, rng);
    return true;
  }
  afterPlay(s, player, rng);
  return true;
}
function playAction(s, player, cardId, target, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id) return false;
  const idx = player.hand.findIndex((c) => c.id === cardId && c.kind !== "path");
  if (idx < 0) return false;
  const card = player.hand[idx];
  const ok = applyAction(s, player, card, target);
  if (!ok) return false;
  player.hand.splice(idx, 1);
  s.discard.push(card);
  afterPlay(s, player, rng);
  return true;
}
function applyAction(s, player, card, target) {
  if (card.kind === "break") {
    const victim = byId(s, target.playerId);
    if (!victim || !card.tool) return false;
    if (victim.id === player.id) return false;
    if (victim.broken.includes(card.tool)) return false;
    victim.broken.push(card.tool);
    feed(s, player.id, "break", victim.id);
    return true;
  }
  if (card.kind === "repair") {
    const victim = byId(s, target.playerId);
    if (!victim || !card.tools?.length) return false;
    const brokenHere = card.tools.filter((t) => victim.broken.includes(t));
    if (brokenHere.length === 0) return false;
    let fix;
    if (brokenHere.length === 1) fix = brokenHere[0];
    else if (target.tool && brokenHere.includes(target.tool)) fix = target.tool;
    else return false;
    victim.broken = victim.broken.filter((t) => t !== fix);
    feed(s, player.id, "repair", victim.id);
    return true;
  }
  if (card.kind === "map") {
    const gk = target.goalKey;
    if (!gk) return false;
    const g = s.board[gk];
    if (!g || g.kind !== "goal" || !g.faceDown) return false;
    const seen = s.seenGoals[player.id] ??= {};
    seen[gk] = g.isGold ? "gold" : "rock";
    feed(s, player.id, "map", gk);
    return true;
  }
  if (card.kind === "rockfall") {
    if (target.x === void 0 || target.y === void 0) return false;
    const cell = s.board[keyOf(target.x, target.y)];
    if (!cell || cell.kind !== "tunnel") return false;
    delete s.board[keyOf(target.x, target.y)];
    if (cell.card) s.discard.push(cell.card);
    feed(s, player.id, "rockfall", keyOf(target.x, target.y));
    return true;
  }
  return false;
}
function discardCard(s, player, cardId, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id) return false;
  const idx = player.hand.findIndex((c) => c.id === cardId);
  if (idx < 0) return false;
  const [card] = player.hand.splice(idx, 1);
  s.discard.push(card);
  feed(s, player.id, "discard");
  afterPlay(s, player, rng);
  return true;
}
function autoDiscard(s, rng = Math.random) {
  if (s.phase !== "playing") return;
  const p = byId(s, s.turn);
  if (!p) return;
  if (p.hand.length === 0) {
    const next = nextTurnPlayer(s);
    if (!next) {
      endRoundSaboteurs(s, rng);
      return;
    }
    s.turn = next.id;
    armTurn(s);
    return;
  }
  const card = p.hand[Math.floor(rng() * p.hand.length)];
  discardCard(s, p, card.id, rng);
}
function drawGoldToValue(deck, value) {
  const taken = [];
  let total = 0;
  for (let i = 0; i < deck.length && total < value; i++) {
    if (total + deck[i].value <= value) {
      taken.push(deck[i]);
      total += deck[i].value;
      deck.splice(i, 1);
      i--;
    }
  }
  while (total < value && deck.length > 0) {
    const c = deck.shift();
    taken.push(c);
    total += c.value;
  }
  return taken;
}
function saboteurPayout(nSaboteurs) {
  return nSaboteurs === 1 ? 4 : nSaboteurs === 4 ? 2 : nSaboteurs >= 2 ? 3 : 0;
}
function recordRound(s, winner, goldCounts) {
  s.roundWinner = winner;
  s.lastRound = {
    round: s.round,
    winner,
    roles: Object.fromEntries(s.players.map((p) => [p.id, p.role ?? "miner"])),
    goldCounts
  };
  s.phase = "roundEnd";
  s.turn = null;
  s.turnEndsAt = null;
  feed(s, "", "round-end", void 0, s.round);
}
function endRoundMiners(s, finder, rng = Math.random) {
  const miners = s.players.filter((p) => p.role === "miner");
  const n = Math.min(miners.length, s.goldDeck.length);
  const cards = s.goldDeck.splice(0, n);
  const order = [];
  const seats = s.players.map((p) => p.id);
  let start = seats.indexOf(finder.id);
  if (finder.role !== "miner") {
    for (let i = 1; i <= seats.length; i++) {
      const cand = s.players[(start - i + seats.length * 2) % seats.length];
      if (cand.role === "miner") {
        start = seats.indexOf(cand.id);
        break;
      }
    }
  }
  for (let i = 0; i < seats.length; i++) {
    const cand = s.players[(start - i + seats.length * 100) % seats.length];
    if (cand.role === "miner") order.push(cand.id);
  }
  s.goldPick = { cards, order, idx: 0, picked: {} };
  s.roundWinner = "miners";
  s.phase = "goldPick";
  s.turn = null;
  s.turnEndsAt = null;
  s.pickEndsAt = s.config.turnSeconds > 0 ? Date.now() + 3e4 : null;
  feed(s, finder.id, "gold-found");
}
function goldPickCurrent(s) {
  if (!s.goldPick) return void 0;
  return byId(s, s.goldPick.order[s.goldPick.idx]);
}
function pickGold(s, player, cardId, rng = Math.random) {
  if (s.phase !== "goldPick" || !s.goldPick) return false;
  if (goldPickCurrent(s)?.id !== player.id) return false;
  const idx = s.goldPick.cards.findIndex((c) => c.id === cardId);
  if (idx < 0) return false;
  const [card] = s.goldPick.cards.splice(idx, 1);
  s.goldPick.picked[player.id] = card;
  player.gold.push(card);
  feed(s, player.id, "gold-pick");
  advanceGoldPick(s, rng);
  return true;
}
function advanceGoldPick(s, rng) {
  if (!s.goldPick) return;
  s.goldPick.idx++;
  while (s.goldPick.idx < s.goldPick.order.length && s.goldPick.cards.length === 0) {
    s.goldPick.idx++;
  }
  if (s.goldPick.idx >= s.goldPick.order.length) {
    const counts = {};
    for (const [id, card] of Object.entries(s.goldPick.picked)) counts[id] = card ? 1 : 0;
    s.goldPick = null;
    s.pickEndsAt = null;
    recordRound(s, "miners", counts);
    return;
  }
  s.pickEndsAt = s.config.turnSeconds > 0 ? Date.now() + 3e4 : null;
}
function autoPickGold(s, rng = Math.random) {
  if (s.phase !== "goldPick" || !s.goldPick) return;
  const p = goldPickCurrent(s);
  if (!p) {
    advanceGoldPick(s, rng);
    return;
  }
  if (s.goldPick.cards.length === 0) {
    advanceGoldPick(s, rng);
    return;
  }
  const card = s.goldPick.cards[Math.floor(rng() * s.goldPick.cards.length)];
  pickGold(s, p, card.id, rng);
}
function endRoundSaboteurs(s, rng = Math.random) {
  const sabs = s.players.filter((p) => p.role === "saboteur");
  const per = saboteurPayout(sabs.length);
  const counts = {};
  for (const p of sabs) {
    const got = drawGoldToValue(s.goldDeck, per);
    p.gold.push(...got);
    counts[p.id] = got.length;
  }
  recordRound(s, "saboteurs", counts);
}
function advanceAfterRoundEnd(s, rng = Math.random) {
  if (s.phase !== "roundEnd") return false;
  if (s.round >= ROUNDS) {
    finishGame(s);
    return true;
  }
  s.round++;
  startRound(s, rng);
  return true;
}
function finishGame(s) {
  const top = Math.max(...s.players.map((p) => nuggets(p)));
  s.winners = s.players.filter((p) => nuggets(p) === top).map((p) => p.id);
  for (const id of s.winners) {
    const w = byId(s, id);
    if (w) w.wins++;
  }
  s.phase = "results";
  s.pickEndsAt = null;
  feed(s, s.winners[0] ?? "", "win");
}
function publicBoard(s) {
  return Object.values(s.board).map((c) => {
    if (c.kind === "goal") {
      return c.faceDown ? { x: c.x, y: c.y, kind: "goal", faceDown: true } : { x: c.x, y: c.y, kind: "goal", faceDown: false, isGold: c.isGold, edges: effEdges(c) };
    }
    if (c.kind === "start") return { x: c.x, y: c.y, kind: "start" };
    return { x: c.x, y: c.y, kind: "tunnel", path: c.card.path, edges: effEdges(c) };
  });
}
function publicState(s) {
  const revealRoles = s.phase === "roundEnd" || s.phase === "results";
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turn: s.turn,
    turnEndsAt: s.turnEndsAt,
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    goldDeckCount: s.goldDeck.length,
    board: publicBoard(s),
    roundWinner: s.roundWinner,
    goldPick: s.goldPick ? { pickerId: s.goldPick.order[s.goldPick.idx] ?? null, remaining: s.goldPick.cards.length, order: [...s.goldPick.order], pickedCount: Object.keys(s.goldPick.picked).length } : null,
    pickEndsAt: s.pickEndsAt,
    lastRound: s.lastRound,
    winners: s.winners,
    feed: s.feed.slice(-20),
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      role: revealRoles ? p.role : null,
      handCount: p.hand.length,
      broken: [...p.broken],
      goldCount: p.gold.length,
      // Nugget totals stay secret until the final results — at round end
      // only the role is revealed (gold cards are counted, not valued).
      nuggets: s.phase === "results" ? nuggets(p) : null,
      wins: p.wins
    }))
  };
}
function privateState(s, me) {
  return {
    myHand: me.hand,
    myRole: me.role,
    myGold: me.gold,
    myNuggets: nuggets(me),
    mySeenGoals: { ...s.seenGoals[me.id] ?? {} },
    // Face-down pick (design screen 9 + official rules): the current
    // picker sees only the remaining cards' ids — never their values.
    // Values stay secret until the final results; picking is by id.
    goldPickCards: s.phase === "goldPick" && goldPickCurrent(s)?.id === me.id ? (s.goldPick?.cards ?? []).map((c) => ({ id: c.id })) : null
  };
}
export {
  BOT_NAMES,
  DEFAULT_CONFIG,
  GOAL_POSITIONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROUNDS,
  START_POS,
  TURN_SECONDS_OPTIONS,
  addBot,
  advanceAfterRoundEnd,
  autoDiscard,
  autoPickGold,
  availableCells,
  availableCellsOnBoard,
  buildActionCards,
  buildGoldDeck,
  buildPathCards,
  buildPlayDeck,
  canPlaceAt,
  canPlaceOnBoard,
  canPlayPath,
  createGame,
  discardCard,
  drawGoldToValue,
  effCardEdges,
  effEdges,
  endRoundMiners,
  endRoundSaboteurs,
  goldPickCurrent,
  handSize,
  keyOf,
  legalCellsForCard,
  legalCellsOnBoard,
  nuggets,
  opp,
  pickGold,
  playAction,
  playPath,
  privateState,
  publicState,
  removeBot,
  rolePool,
  rot180,
  saboteurPayout,
  shuffle,
  startGame,
  startRound
};
