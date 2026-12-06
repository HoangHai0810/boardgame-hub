// games/ma-soi/logic.ts
var MIN_PLAYERS = 6;
var MAX_PLAYERS = 12;
var NIGHT_STEP_MS = 3e4;
var DISCUSSION_MS = 12e4;
var VOTE_MS = 6e4;
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    night: 0,
    players: [],
    discussionMs: DISCUSSION_MS,
    nightStep: null,
    nightEndsAt: null,
    discussionEndsAt: null,
    voteEndsAt: null,
    revealReady: [],
    dayReady: [],
    roleOverrides: {},
    chat: [],
    nightDeaths: [],
    lastVoteOut: null,
    voteTie: false,
    winner: null,
    wolfChat: [],
    wolfConfirmed: []
  };
}
function defaultRoleConfig(n) {
  return { wolves: n >= 9 ? 3 : 2, witch: n >= 8, hunter: n >= 10 };
}
function effectiveRoleConfig(n, overrides) {
  const base = defaultRoleConfig(n);
  let wolves = Math.max(2, Math.min(3, overrides.wolves ?? base.wolves));
  let witch = overrides.witch ?? base.witch;
  let hunter = overrides.hunter ?? base.hunter;
  const specials = () => wolves + 2 + (witch ? 1 : 0) + (hunter ? 1 : 0);
  if (specials() > n - 1 && hunter) hunter = false;
  if (specials() > n - 1 && witch) witch = false;
  while (specials() > n - 1 && wolves > 2) wolves--;
  return { wolves, witch, hunter };
}
function roleTable(n, overrides = {}) {
  const c = effectiveRoleConfig(n, overrides);
  const table = [
    { role: "wolf", count: c.wolves },
    { role: "seer", count: 1 },
    { role: "guardian", count: 1 }
  ];
  if (c.witch) table.push({ role: "witch", count: 1 });
  if (c.hunter) table.push({ role: "hunter", count: 1 });
  const special = table.reduce((a, t) => a + t.count, 0);
  table.push({ role: "villager", count: Math.max(0, n - special) });
  return table;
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
    alive: true,
    hasVoted: false,
    vote: null,
    wins: 0,
    seerPeeks: [],
    witchSaveLeft: true,
    witchKillLeft: true,
    witchActedNight: 0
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
function assignRoles(s, rng = Math.random) {
  const roles = [];
  for (const t of roleTable(s.players.length, s.roleOverrides)) for (let i = 0; i < t.count; i++) roles.push(t.role);
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  s.players.forEach((p, i) => {
    p.role = roles[i];
    p.alive = true;
    p.hasVoted = false;
    p.vote = null;
    p.wolfPick = null;
    p.seerPeeks = [];
    p.witchSaveLeft = true;
    p.witchKillLeft = true;
    p.witchActedNight = 0;
    p.guardianLastTarget = null;
  });
  s.nightDeaths = [];
  s.lastVoteOut = null;
  s.voteTie = false;
  s.winner = null;
  s.pendingHunterShot = null;
  s.wolfTarget = null;
  s.guardianTarget = null;
  s.witchKillTarget = null;
  s.witchSaved = false;
  s.wolfChat = [];
  s.wolfConfirmed = [];
}
var alive = (s) => s.players.filter((p) => p.alive);
var wolvesAlive = (s) => s.players.filter((p) => p.alive && p.role === "wolf");
var villagersAlive = (s) => s.players.filter((p) => p.alive && p.role !== "wolf");
var byId = (s, id) => s.players.find((p) => p.id === id);
function checkWin(s) {
  if (wolvesAlive(s).length === 0) return "villagers";
  if (wolvesAlive(s).length >= villagersAlive(s).length) return "wolves";
  return null;
}
function kill(s, p, cause) {
  p.alive = false;
  const d = { id: p.id, name: p.name, role: p.role, cause };
  if (p.role === "hunter") s.pendingHunterShot = p.id;
  return d;
}
function wolfPick(s, wolf, targetId) {
  if (s.phase !== "night" || s.nightStep !== "wolves") return false;
  if (!wolf.alive || wolf.role !== "wolf") return false;
  if (s.wolfConfirmed.includes(wolf.id)) return false;
  const t = byId(s, targetId);
  if (!t || !t.alive || t.role === "wolf") return false;
  wolf.wolfPick = targetId;
  wolf.wolfPickTs = Date.now();
  return true;
}
function wolfChatMsg(s, wolf, text) {
  if (s.phase !== "night") return false;
  if (!wolf.alive || wolf.role !== "wolf") return false;
  const clean = text.replace(/[<>]/g, "").trim().slice(0, 300);
  if (!clean) return false;
  s.wolfChat.push({ fromId: wolf.id, fromName: wolf.name, text: clean, ts: Date.now() });
  return true;
}
function wolfConfirm(s, wolf) {
  if (s.phase !== "night" || s.nightStep !== "wolves") return false;
  if (!wolf.alive || wolf.role !== "wolf") return false;
  if (!wolf.wolfPick) return false;
  if (!s.wolfConfirmed.includes(wolf.id)) s.wolfConfirmed.push(wolf.id);
  return true;
}
function resolveWolfTarget(s) {
  const picks = s.players.filter((p) => p.alive && p.role === "wolf" && p.wolfPick);
  if (!picks.length) return null;
  const count = /* @__PURE__ */ new Map();
  for (const p of picks) {
    const e = count.get(p.wolfPick) ?? { n: 0, ts: p.wolfPickTs ?? 0 };
    e.n++;
    e.ts = Math.min(e.ts || p.wolfPickTs, p.wolfPickTs);
    count.set(p.wolfPick, e);
  }
  let best = null;
  let bestN = 0;
  let bestTs = Infinity;
  for (const [id, e] of count) if (e.n > bestN || e.n === bestN && e.ts < bestTs) {
    best = id;
    bestN = e.n;
    bestTs = e.ts;
  }
  return best;
}
function seerPeek(s, seer, targetId) {
  if (s.phase !== "night" || s.nightStep !== "seer") return false;
  if (!seer.alive || seer.role !== "seer") return false;
  const t = byId(s, targetId);
  if (!t || !t.alive || t.id === seer.id) return false;
  if (seer.seerPeeks.some((x) => x.targetId === targetId)) return false;
  seer.seerPeeks.push({ targetId, isWolf: t.role === "wolf" });
  return true;
}
function guardianProtect(s, g, targetId) {
  if (s.phase !== "night" || s.nightStep !== "guardian") return false;
  if (!g.alive || g.role !== "guardian") return false;
  const t = byId(s, targetId);
  if (!t || !t.alive) return false;
  if (g.guardianLastTarget === targetId) return false;
  s.guardianTarget = targetId;
  g.guardianLastTarget = targetId;
  return true;
}
function witchSave(s, w) {
  if (s.phase !== "night" || s.nightStep !== "witch") return false;
  if (!w.alive || w.role !== "witch" || !w.witchSaveLeft) return false;
  if (w.witchActedNight === s.night) return false;
  if (!s.wolfTarget) return false;
  w.witchSaveLeft = false;
  w.witchActedNight = s.night;
  s.witchSaved = true;
  return true;
}
function witchKill(s, w, targetId) {
  if (s.phase !== "night" || s.nightStep !== "witch") return false;
  if (!w.alive || w.role !== "witch" || !w.witchKillLeft) return false;
  if (w.witchActedNight === s.night) return false;
  const t = byId(s, targetId);
  if (!t || !t.alive || t.id === w.id) return false;
  w.witchKillLeft = false;
  w.witchActedNight = s.night;
  s.witchKillTarget = targetId;
  return true;
}
function hunterShoot(s, h, targetId) {
  if (s.phase !== "night" || s.nightStep !== "hunter") return false;
  if (s.pendingHunterShot !== h.id || h.alive) return false;
  const t = byId(s, targetId);
  if (!t || !t.alive || t.id === h.id) return false;
  s.pendingHunterShot = null;
  s.nightDeaths.push(kill(s, t, "hunter"));
  return true;
}
function resolveNight(s) {
  const deaths = [];
  const victim = s.wolfTarget ? byId(s, s.wolfTarget) : null;
  if (victim && victim.alive) {
    const saved = s.witchSaved || s.guardianTarget === victim.id;
    if (!saved) deaths.push(kill(s, victim, "wolves"));
  }
  const wk = s.witchKillTarget ? byId(s, s.witchKillTarget) : null;
  if (wk && wk.alive) deaths.push(kill(s, wk, "witch"));
  s.nightDeaths = [...s.nightDeaths, ...deaths];
  return s.nightDeaths;
}
function castVote(s, voter, targetId) {
  if (s.phase !== "voting") return false;
  if (!voter.alive || voter.hasVoted) return false;
  const t = byId(s, targetId);
  if (!t || !t.alive || t.id === voter.id) return false;
  voter.vote = targetId;
  voter.hasVoted = true;
  return true;
}
function applyDefaultVotes(s, rng = Math.random) {
  const targets = alive(s);
  for (const p of s.players) {
    if (!p.alive || p.hasVoted) continue;
    const opts = targets.filter((t) => t.id !== p.id);
    if (opts.length) {
      p.vote = opts[Math.floor(rng() * opts.length)].id;
      p.hasVoted = true;
    }
  }
}
function resolveVotes(s) {
  const count = /* @__PURE__ */ new Map();
  for (const p of s.players) if (p.alive && p.vote) count.set(p.vote, (count.get(p.vote) ?? 0) + 1);
  let top = 0;
  let topId = null;
  let tied = false;
  for (const [id, n] of count) {
    if (n > top) {
      top = n;
      topId = id;
      tied = false;
    } else if (n === top) tied = true;
  }
  s.voteTie = tied || topId === null;
  if (s.voteTie || !topId) {
    s.lastVoteOut = null;
    return null;
  }
  const out = byId(s, topId);
  const d = kill(s, out, "vote");
  s.lastVoteOut = d;
  return d;
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    night: s.night,
    discussionMs: s.discussionMs,
    nightStep: s.nightStep,
    nightEndsAt: s.nightEndsAt,
    discussionEndsAt: s.discussionEndsAt,
    voteEndsAt: s.voteEndsAt,
    revealReady: s.revealReady,
    dayReady: s.dayReady,
    chat: s.chat,
    nightDeaths: s.phase === "results" ? s.nightDeaths : s.nightDeaths.map((d) => ({ ...d, role: void 0 })),
    // Death records carry the role in the engine, but the table only
    // learns it at results — strip it during play (same rule as below).
    lastVoteOut: s.phase === "results" || !s.lastVoteOut ? s.lastVoteOut : { ...s.lastVoteOut, role: void 0 },
    voteTie: s.voteTie,
    pendingHunterShot: s.pendingHunterShot,
    winner: s.winner,
    roleOverrides: s.roleOverrides,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      alive: p.alive,
      hasVoted: p.hasVoted,
      wins: p.wins,
      // Roles stay secret until the game ends — even the dead keep
      // theirs (the table must deduce, not be told; live report
      // 2026-11-25). At results, EVERYONE's role is revealed (like
      // Cheese Thief's inResults spread).
      role: s.phase !== "results" ? void 0 : p.role
    }))
  };
}
function privateState(s, me) {
  const wolves = me.role === "wolf" ? s.players.filter((p) => p.role === "wolf").map((p) => ({ id: p.id, name: p.name, alive: p.alive })) : [];
  return {
    myRole: me.role,
    myVote: me.vote,
    wolfTeam: wolves,
    seerPeeks: me.seerPeeks,
    witchSaveLeft: me.witchSaveLeft,
    witchKillLeft: me.witchKillLeft,
    guardianLastTarget: me.guardianLastTarget,
    wolfPick: me.wolfPick ?? null,
    // The witch sees tonight's victim (or that nobody was attacked).
    nightVictim: me.role === "witch" ? s.wolfTarget ?? null : null,
    canShoot: s.pendingHunterShot === me.id && !me.alive,
    // Live wolf consensus, for the wolves' own screen only.
    wolfPicks: me.role === "wolf" ? s.players.filter((p) => p.role === "wolf" && p.alive && p.wolfPick).map((p) => ({ id: p.id, targetId: p.wolfPick })) : [],
    // Wolves-only night chat + whether I locked my pick. Both are empty
    // / false for everyone who is not a wolf.
    wolfChat: me.role === "wolf" ? s.wolfChat : [],
    wolfConfirmed: me.role === "wolf" ? s.wolfConfirmed.includes(me.id) : false
  };
}
export {
  BOT_NAMES,
  DISCUSSION_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NIGHT_STEP_MS,
  VOTE_MS,
  addBot,
  alive,
  applyDefaultVotes,
  assignRoles,
  castVote,
  checkWin,
  createGame,
  defaultRoleConfig,
  effectiveRoleConfig,
  guardianProtect,
  hunterShoot,
  privateState,
  publicState,
  removeBot,
  resolveNight,
  resolveVotes,
  resolveWolfTarget,
  roleTable,
  seerPeek,
  villagersAlive,
  witchKill,
  witchSave,
  wolfChatMsg,
  wolfConfirm,
  wolfPick,
  wolvesAlive
};
