// games/sushi-go/logic.ts
var MIN_PLAYERS = 2;
var MAX_PLAYERS = 5;
var ROUNDS = 3;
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

// games/sushi-go/bots.ts
var DUMPLING_POINTS2 = [0, 1, 3, 6, 10, 15];
var countKind = (p, kind) => p.tableau.filter((c) => c.kind === kind).length;
var myMaki = (p) => p.tableau.reduce((a, c) => a + makiIcons(c.kind), 0);
function nextPlayer(s, bot) {
  const idx = s.players.findIndex((p) => p.id === bot.id);
  if (idx < 0) return null;
  const n = s.players.length;
  return passDirection(s) === "left" ? s.players[(idx - 1 + n) % n] : s.players[(idx + 1) % n];
}
function cardValue(s, bot, card) {
  const handLeft = bot.hand.length;
  switch (card.kind) {
    case "tempura": {
      const have = countKind(bot, "tempura");
      if (have % 2 === 1) return 5;
      return handLeft >= 4 ? 2.1 : 0.9;
    }
    case "sashimi": {
      const have = countKind(bot, "sashimi") % 3;
      if (have === 2) return 10;
      if (have === 1) return handLeft >= 4 ? 3.4 : 1.4;
      return handLeft >= 5 ? 1.7 : 0.7;
    }
    case "dumpling": {
      const have = Math.min(countKind(bot, "dumpling"), 5);
      return DUMPLING_POINTS2[Math.min(have + 1, 5)] - DUMPLING_POINTS2[have];
    }
    case "salmon":
    case "squid":
    case "egg": {
      const v = nigiriValue(card.kind);
      return unusedWasabi(bot) > 0 ? v * 3 : v;
    }
    case "wasabi": {
      if (handLeft <= 2) return 0.4;
      return 1.2 + Math.min(2.2, handLeft * 0.22);
    }
    case "chopsticks":
      return handLeft >= 5 ? 2 : 0.8;
    case "pudding": {
      const counts = s.players.map((p) => p.puddings.length);
      const min = Math.min(...counts);
      let v = 1 + s.round * 0.35;
      if (bot.puddings.length === min && s.players.length > 2) v += 1.6;
      if (bot.puddings.length >= Math.max(...counts)) v += 0.5;
      return v;
    }
    case "maki1":
    case "maki2":
    case "maki3": {
      const icons = makiIcons(card.kind);
      const mine = myMaki(bot);
      const best = Math.max(0, ...s.players.filter((p) => p.id !== bot.id).map(myMaki));
      let v = icons * 1.05;
      if (mine <= best && mine + icons > best) v += 2;
      else if (mine + icons === best && best > 0) v += 0.8;
      return v;
    }
  }
}
function denialValue(s, bot, card) {
  const next = nextPlayer(s, bot);
  if (!next) return 0;
  if (card.kind === "sashimi" && countKind(next, "sashimi") % 3 === 2) return 1.4;
  if (card.kind === "tempura" && countKind(next, "tempura") % 2 === 1) return 0.9;
  if (isNigiri(card.kind) && unusedWasabi(next) > 0) return nigiriValue(card.kind) * 0.5;
  if (makiIcons(card.kind) >= 2 && myMaki(next) >= myMaki(bot)) return 0.6;
  return 0;
}
function botPick(s, bot, rng = Math.random) {
  const ranked = [...bot.hand].map((c) => ({ c, v: cardValue(s, bot, c) + denialValue(s, bot, c) + rng() * 0.3 })).sort((a, b) => b.v - a.v);
  const best = ranked[0];
  if (!best) return { cardIds: [], useChopsticks: false };
  if (hasChopsticks(bot) && bot.hand.length >= 4 && ranked[1] && ranked[1].v >= 2.4) {
    return { cardIds: [best.c.id, ranked[1].c.id], useChopsticks: true };
  }
  return { cardIds: [best.c.id], useChopsticks: false };
}

// client/src/games/sushi-go/hostEngine.ts
var cleanName = (n) => n.replace(/[<>]/g, "").trim().slice(0, 20) || "Sushi";
var HostEngine = class {
  constructor(code, hooks) {
    this.hooks = hooks;
    this.state = createGame(code);
  }
  state;
  timers = [];
  lastChat = /* @__PURE__ */ new Map();
  /** Bot picks already scheduled (one key per turn). driveBots() re-runs
   *  after every broadcast, so without this a bot would collect a new
   *  timer on every state change. */
  botPending = /* @__PURE__ */ new Set();
  later(ms, fn) {
    this.timers.push(setTimeout(fn, ms));
  }
  clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.botPending.clear();
  }
  broadcast() {
    const pub = publicState(this.state);
    this.hooks.sendPub(pub);
    for (const p of this.state.players) if (!p.isBot) this.hooks.sendPriv(p.id, privateState(this.state, p));
    this.driveBots();
  }
  /** Make sure every bot that owes a pick has one scheduled. Called
   *  after every broadcast, so a bot whose timer was wiped by a phase
   *  transition is simply re-scheduled. Delays are human-like on
   *  purpose: an instant bot betrays that it is a bot. */
  driveBots() {
    const s = this.state;
    if (s.phase !== "playing") return;
    for (const b of s.players) {
      if (!b.isBot || !b.connected || s.picks[b.id] || !b.hand.length) continue;
      const key = `pick:${s.round}:${s.turnCount}:${b.id}`;
      if (this.botPending.has(key)) continue;
      this.botPending.add(key);
      this.later(900 + Math.random() * 1600, () => {
        this.botPending.delete(key);
        const st = this.state;
        if (st.phase !== "playing" || st.picks[b.id] || !b.hand.length) return;
        const pick = botPick(st, b);
        if (pick.cardIds.length && pickCards(st, b, pick.cardIds, pick.useChopsticks)) this.sync();
      });
    }
  }
  sync() {
    this.armTimers();
    this.broadcast();
  }
  /** The pick clock re-arms from pickEndsAt after every broadcast; on
   *  expiry everyone without a pick gets a random card. pickSeconds 0
   *  ("Tự do", design v56) means no clock: pickEndsAt stays null and
   *  this arm is a no-op — one AFK player can then hold the table, by
   *  the host's explicit choice. */
  armTimers() {
    this.clear();
    const s = this.state;
    if (s.phase !== "playing" || !s.pickEndsAt) return;
    const ms = Math.max(0, s.pickEndsAt - Date.now());
    this.later(ms, () => {
      if (this.state.phase !== "playing") return;
      autoPick(this.state);
      this.sync();
    });
  }
  addPlayer(id, name, isHost, avatar) {
    let p = this.state.players.find((x) => x.id === id);
    if (p) {
      p.connected = true;
      if (avatar) p.avatar = avatar;
      return p;
    }
    if (this.state.phase !== "lobby") {
      const seats = this.state.players.filter((x) => !x.connected && x.name === cleanName(name));
      if (seats.length === 1) {
        p = seats[0];
        const oldId = p.id;
        p.id = id;
        p.connected = true;
        if (avatar) p.avatar = avatar;
        if (this.state.picks[oldId]) {
          this.state.picks[id] = this.state.picks[oldId];
          delete this.state.picks[oldId];
        }
        return p;
      }
      this.hooks.sendError?.(id, "GAME_STARTED");
      return { id, name: cleanName(name), isHost: false, connected: false, hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0, avatar };
    }
    p = { id, name: cleanName(name), isHost, connected: true, hand: [], tableau: [], dipped: [], puddings: [], score: 0, wins: 0, avatar };
    this.state.players.push(p);
    return p;
  }
  startRound() {
    this.clear();
    const s = this.state;
    s.phase = "playing";
    startRound(s);
    this.sync();
  }
  /** Re-arm the phase timers of a RESTORED state (host migration): the
   *  deadline lives in the state itself, so the successor engine simply
   *  re-schedules whatever the dead host had pending. */
  resumeTimers() {
    if (this.state.phase === "playing") {
      this.armTimers();
      this.driveBots();
    }
  }
  /** Stop a superseded engine (its room migrated to a successor host). */
  dispose() {
    this.clear();
  }
  handle(player, msg) {
    const s = this.state;
    switch (msg.action) {
      case "setConfig": {
        if (!player.isHost || s.phase !== "lobby") return;
        const c = msg.config;
        if (!c) return;
        if (typeof c.pickSeconds === "number" && [20, 30, 45, 0].includes(c.pickSeconds)) s.config.pickSeconds = c.pickSeconds;
        if (typeof c.passRightRound2 === "boolean") s.config.passRightRound2 = c.passRightRound2;
        this.broadcast();
        break;
      }
      case "startGame": {
        if (!player.isHost) return;
        if (s.phase !== "lobby" && s.phase !== "results") return;
        if (s.players.filter((p) => p.connected).length < MIN_PLAYERS) return;
        this.clear();
        startGame(s);
        this.sync();
        break;
      }
      case "nextRound": {
        if (!player.isHost) return;
        if (advanceAfterRoundEnd(s)) this.sync();
        break;
      }
      case "addBot": {
        if (!player.isHost || s.phase !== "lobby") return;
        if (addBot(s)) this.broadcast();
        break;
      }
      case "removeBot": {
        if (!player.isHost || s.phase !== "lobby" || !msg.targetId) return;
        if (removeBot(s, String(msg.targetId))) this.broadcast();
        break;
      }
      case "pickCards": {
        if (!Array.isArray(msg.cardIds) || msg.cardIds.length === 0) return;
        if (pickCards(s, player, msg.cardIds.map(String), !!msg.useChopsticks)) this.sync();
        break;
      }
      case "chat": {
        const now = Date.now();
        if (now - (this.lastChat.get(player.id) ?? 0) < 400) return;
        this.lastChat.set(player.id, now);
        const text = String(msg.text ?? "").replace(/[<>]/g, "").trim().slice(0, 300);
        if (text) {
          s.chat.push({ fromId: player.id, fromName: player.name, text, ts: now });
          this.broadcast();
        }
        break;
      }
      case "kick": {
        if (!player.isHost || s.phase !== "lobby" || !msg.targetId || msg.targetId === player.id) break;
        const target = s.players.find((p) => p.id === msg.targetId);
        if (!target || target.isHost) break;
        s.players = s.players.filter((p) => p.id !== target.id);
        this.hooks.sendError?.(target.id, "KICKED");
        this.broadcast();
        break;
      }
      case "playAgain":
        if (player.isHost && s.phase === "results") {
          s.round = 1;
          s.phase = "lobby";
          s.pickEndsAt = null;
          s.picks = {};
          s.roundScores = [];
          s.puddingScores = {};
          s.winners = null;
          s.players.forEach((p) => {
            p.hand = [];
            p.tableau = [];
            p.dipped = [];
            p.puddings = [];
            p.score = 0;
          });
          this.broadcast();
        }
        break;
    }
  }
  disconnect(playerId) {
    const s = this.state;
    const p = s.players.find((x) => x.id === playerId);
    if (!p) return;
    p.connected = false;
    if (s.phase === "lobby" || s.phase === "results") {
      s.players = s.players.filter((x) => x.id !== playerId);
      if (s.players.length && !s.players.some((x) => x.isHost)) {
        const next = s.players.find((x) => !x.isBot) ?? s.players[0];
        next.isHost = true;
      }
    } else if (p.isHost) {
      const next = s.players.find((x) => x.connected && !x.isBot && x.id !== playerId) ?? s.players.find((x) => x.connected && x.id !== playerId);
      if (next) s.players.forEach((x) => {
        x.isHost = x.id === next.id;
      });
    }
    if (s.phase === "playing") maybeResolve(s);
    this.sync();
  }
  canAcceptJoin(playerId) {
    if (this.state.players.some((p) => p.id === playerId)) return "ok";
    if (this.state.phase === "lobby") {
      if (this.state.players.length >= MAX_PLAYERS) return "full";
      return "ok";
    }
    if (this.state.phase === "playing" || this.state.phase === "roundEnd") {
      return this.state.players.some((p) => !p.connected) ? "ok" : "started";
    }
    return "started";
  }
};
export {
  HostEngine
};
