// games/sushi-go/logic.ts
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 5;
var ROUNDS = 3;
var PICK_SECONDS_OPTIONS = [20, 30, 60];
var DEFAULT_CONFIG = { pickSeconds: 30, passRightRound2: false };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    deck: [],
    turnCount: 0,
    pickEndsAt: null,
    picks: {},
    roundScores: [],
    puddingScores: {},
    winners: null,
    chat: [],
    feed: []
  };
}
function buildDeck() {
  const deck = [];
  const add = (kind, n) => {
    for (let i = 0; i < n; i++) deck.push({ id: `${kind}-${i}`, kind });
  };
  add("tempura", 14);
  add("sashimi", 14);
  add("dumpling", 14);
  add("maki1", 6);
  add("maki2", 12);
  add("maki3", 8);
  add("salmon", 10);
  add("squid", 5);
  add("egg", 5);
  add("pudding", 10);
  add("wasabi", 6);
  add("chopsticks", 4);
  return deck;
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function dealCount(nPlayers) {
  return nPlayers <= 2 ? 10 : nPlayers === 3 ? 9 : nPlayers === 4 ? 8 : 7;
}
var byId = (s, id) => s.players.find((p) => p.id === id);
var isNigiri = (k) => k === "salmon" || k === "squid" || k === "egg";
var nigiriValue = (k) => k === "squid" ? 3 : k === "salmon" ? 2 : 1;
var makiIcons = (k) => k === "maki1" ? 1 : k === "maki2" ? 2 : k === "maki3" ? 3 : 0;
var DUMPLING_POINTS = [0, 1, 3, 6, 10, 15];
function feed(s, actorId, kind, targetId, count) {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count });
  if (s.feed.length > 30) s.feed = s.feed.slice(-30);
}
function unusedWasabi(p) {
  return p.tableau.filter((c) => c.kind === "wasabi").length - p.dipped.length;
}
function hasChopsticks(p) {
  return p.tableau.some((c) => c.kind === "chopsticks");
}
function placeCard(p, card, avail) {
  if (card.kind === "pudding") {
    p.puddings.push(card);
    return;
  }
  if (isNigiri(card.kind) && avail.n > 0) {
    p.dipped.push(card.id);
    avail.n--;
  }
  p.tableau.push(card);
}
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
    tableau: [],
    dipped: [],
    puddings: [],
    score: 0,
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
function startRound(s, rng = Math.random) {
  const n = dealCount(s.players.length);
  for (const p of s.players) {
    p.hand = [];
    p.tableau = [];
    p.dipped = [];
    for (let i = 0; i < n; i++) {
      const c = s.deck.pop();
      if (c) p.hand.push(c);
    }
  }
  s.picks = {};
  s.turnCount = 1;
  s.phase = "playing";
  s.pickEndsAt = s.config.pickSeconds > 0 ? Date.now() + s.config.pickSeconds * 1e3 : null;
  feed(s, "", "round-start", void 0, s.round);
}
function startGame(s, rng = Math.random) {
  s.deck = shuffle(buildDeck(), rng);
  s.round = 1;
  s.roundScores = [];
  s.puddingScores = {};
  s.winners = null;
  for (const p of s.players) {
    p.score = 0;
    p.puddings = [];
  }
  feed(s, "", "start");
  startRound(s, rng);
}
function passDirection(s) {
  return s.round === 2 && s.config.passRightRound2 ? "right" : "left";
}
function canPick(s, player) {
  return s.phase === "playing" && !s.picks[player.id] && player.hand.length > 0;
}
function pickCards(s, player, cardIds, useChopsticks, rng = Math.random) {
  if (!canPick(s, player)) return false;
  if (useChopsticks) {
    if (cardIds.length !== 2 || !hasChopsticks(player) || player.hand.length < 2) return false;
  } else if (cardIds.length !== 1) {
    return false;
  }
  if (new Set(cardIds).size !== cardIds.length) return false;
  for (const id of cardIds) if (!player.hand.some((c) => c.id === id)) return false;
  s.picks[player.id] = { cardIds: [...cardIds], useChopsticks };
  if (useChopsticks) feed(s, player.id, "chopsticks");
  maybeResolve(s, rng);
  return true;
}
function maybeResolve(s, rng = Math.random) {
  if (s.phase !== "playing") return;
  const waiting = s.players.filter((p) => !s.picks[p.id] && p.connected);
  if (waiting.length === 0) resolvePickPhase(s, rng);
}
function autoPick(s, rng = Math.random) {
  if (s.phase !== "playing") return;
  for (const p of s.players) {
    if (s.picks[p.id] || !p.hand.length) continue;
    const card = p.hand[Math.floor(rng() * p.hand.length)];
    s.picks[p.id] = { cardIds: [card.id], useChopsticks: false };
  }
  resolvePickPhase(s, rng);
}
function resolvePickPhase(s, rng = Math.random) {
  if (s.phase !== "playing") return;
  for (const p of s.players) {
    if (s.picks[p.id] || !p.hand.length) continue;
    const card = p.hand[Math.floor(rng() * p.hand.length)];
    s.picks[p.id] = { cardIds: [card.id], useChopsticks: false };
  }
  for (const p of s.players) {
    const pick = s.picks[p.id];
    if (!pick) continue;
    const avail = { n: unusedWasabi(p) };
    for (const id of pick.cardIds) {
      const idx = p.hand.findIndex((c) => c.id === id);
      if (idx < 0) continue;
      const [card] = p.hand.splice(idx, 1);
      placeCard(p, card, avail);
    }
    if (pick.useChopsticks) {
      const ci = p.tableau.findIndex((c) => c.kind === "chopsticks");
      if (ci >= 0) {
        const [c] = p.tableau.splice(ci, 1);
        p.hand.push(c);
      }
    }
  }
  const dir = passDirection(s);
  const hands = s.players.map((p) => p.hand);
  const n = s.players.length;
  for (let i = 0; i < n; i++) {
    const from = dir === "left" ? (i + 1) % n : (i - 1 + n) % n;
    s.players[i].hand = hands[from];
  }
  s.picks = {};
  const done = s.players.every((p) => p.hand.length <= 1);
  if (done) {
    for (const p of s.players) {
      if (p.hand.length === 1) {
        const avail = { n: unusedWasabi(p) };
        placeCard(p, p.hand[0], avail);
        p.hand = [];
      }
    }
    endRound(s);
    return;
  }
  s.turnCount++;
  s.pickEndsAt = s.config.pickSeconds > 0 ? Date.now() + s.config.pickSeconds * 1e3 : null;
}
function scoreTableau(p) {
  let tempura = 0, sashimi = 0, dumpling = 0, nigiri = 0;
  for (const c of p.tableau) {
    if (c.kind === "tempura") tempura++;
    else if (c.kind === "sashimi") sashimi++;
    else if (c.kind === "dumpling") dumpling++;
    else if (isNigiri(c.kind)) nigiri += nigiriValue(c.kind) * (p.dipped.includes(c.id) ? 3 : 1);
  }
  return {
    tempura: Math.floor(tempura / 2) * 5,
    sashimi: Math.floor(sashimi / 3) * 10,
    dumpling: DUMPLING_POINTS[Math.min(dumpling, 5)],
    nigiri
  };
}
function scoreMaki(players) {
  const icons = /* @__PURE__ */ new Map();
  for (const p of players) {
    const n = p.tableau.reduce((a, c) => a + makiIcons(c.kind), 0);
    if (n > 0) icons.set(p.id, n);
  }
  const out = {};
  if (!icons.size) return out;
  const max = Math.max(...icons.values());
  const first = [...icons.entries()].filter(([, v]) => v === max).map(([id]) => id);
  for (const id of first) out[id] = Math.floor(6 / first.length);
  if (first.length === 1) {
    const rest = [...icons.entries()].filter(([, v]) => v < max);
    if (rest.length) {
      const second = Math.max(...rest.map(([, v]) => v));
      const tied = rest.filter(([, v]) => v === second).map(([id]) => id);
      for (const id of tied) out[id] = Math.floor(3 / tied.length);
    }
  }
  return out;
}
function scoreRound(s) {
  const maki = scoreMaki(s.players);
  const per = {};
  for (const p of s.players) {
    const t = scoreTableau(p);
    const total = (maki[p.id] ?? 0) + t.tempura + t.sashimi + t.dumpling + t.nigiri;
    per[p.id] = { maki: maki[p.id] ?? 0, ...t, total };
  }
  return { round: s.round, per };
}
function scorePuddings(players) {
  const counts = players.map((p) => p.puddings.length);
  const max = Math.max(...counts);
  const min = Math.min(...counts);
  const out = {};
  if (max === min) return out;
  const most = players.filter((p) => p.puddings.length === max);
  for (const p of most) out[p.id] = Math.floor(6 / most.length);
  if (players.length > 2) {
    const least = players.filter((p) => p.puddings.length === min);
    for (const p of least) out[p.id] = (out[p.id] ?? 0) - Math.floor(6 / least.length);
  }
  return out;
}
function endRound(s) {
  const rs = scoreRound(s);
  s.roundScores.push(rs);
  for (const p of s.players) p.score += rs.per[p.id]?.total ?? 0;
  feed(s, "", "round-scored", void 0, s.round);
  s.phase = "roundEnd";
  s.pickEndsAt = null;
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
  s.puddingScores = scorePuddings(s.players);
  for (const p of s.players) p.score += s.puddingScores[p.id] ?? 0;
  const top = Math.max(...s.players.map((p) => p.score));
  let leaders = s.players.filter((p) => p.score === top);
  if (leaders.length > 1) {
    const mostPud = Math.max(...leaders.map((p) => p.puddings.length));
    leaders = leaders.filter((p) => p.puddings.length === mostPud);
  }
  s.winners = leaders.map((p) => p.id);
  for (const id of s.winners) {
    const w = byId(s, id);
    if (w) w.wins++;
  }
  s.phase = "results";
  s.pickEndsAt = null;
  feed(s, s.winners[0] ?? "", "win");
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turnCount: s.turnCount,
    pickEndsAt: s.pickEndsAt,
    passDirection: passDirection(s),
    picksMade: Object.keys(s.picks),
    deckCount: s.deck.length,
    roundScores: s.roundScores,
    puddingScores: s.puddingScores,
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
      handCount: p.hand.length,
      tableau: p.tableau,
      dipped: p.dipped,
      puddingCount: p.puddings.length,
      score: p.score,
      wins: p.wins
    }))
  };
}
function privateState(s, me) {
  return {
    myHand: me.hand,
    myPick: s.picks[me.id] ?? null,
    hasChopsticks: hasChopsticks(me)
  };
}
export {
  BOT_NAMES,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PICK_SECONDS_OPTIONS,
  ROUNDS,
  addBot,
  advanceAfterRoundEnd,
  autoPick,
  buildDeck,
  canPick,
  createGame,
  dealCount,
  hasChopsticks,
  isNigiri,
  makiIcons,
  maybeResolve,
  nigiriValue,
  passDirection,
  pickCards,
  privateState,
  publicState,
  removeBot,
  resolvePickPhase,
  scoreMaki,
  scorePuddings,
  scoreRound,
  scoreTableau,
  shuffle,
  startGame,
  startRound,
  unusedWasabi
};
