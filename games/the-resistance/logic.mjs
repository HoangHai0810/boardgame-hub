// games/the-resistance/logic.ts
var MIN_PLAYERS = 5;
var MAX_PLAYERS = 10;
var MISSION_COUNT = 5;
var REJECT_LIMIT = 5;
var WIN_MISSIONS = 3;
var ROLE_TABLE = {
  5: [3, 2],
  6: [4, 2],
  7: [4, 3],
  8: [5, 3],
  9: [6, 3],
  10: [6, 4]
};
var TEAM_SIZES = {
  5: [2, 3, 2, 3, 3],
  6: [2, 3, 4, 3, 4],
  7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5],
  9: [3, 4, 4, 5, 5],
  10: [3, 4, 4, 5, 5]
};
function teamSizeFor(playerCount, missionIndex) {
  return TEAM_SIZES[playerCount]?.[missionIndex] ?? 0;
}
function failsNeeded(playerCount, missionIndex) {
  return missionIndex === 3 && playerCount >= 7 ? 2 : 1;
}
var DEFAULT_CONFIG = {
  turnSeconds: 60,
  mode: "resistance",
  avalon: { percival: true, morgana: true, mordred: false, oberon: false }
};
function defaultAvalon(playerCount) {
  if (playerCount <= 6) return { percival: true, morgana: true, mordred: false, oberon: false };
  if (playerCount === 7) return { percival: true, morgana: true, mordred: false, oberon: true };
  if (playerCount <= 9) return { percival: true, morgana: true, mordred: true, oberon: false };
  return { percival: true, morgana: true, mordred: true, oberon: true };
}
function normalizeAvalon(playerCount, opts) {
  const [nGood, nEvil] = ROLE_TABLE[playerCount] ?? [3, 2];
  const out = { ...opts };
  if (nGood - 1 < 1) out.percival = false;
  const evilSlots = Math.max(0, nEvil - 1);
  const evilOn = () => (out.morgana ? 1 : 0) + (out.mordred ? 1 : 0) + (out.oberon ? 1 : 0);
  if (evilOn() > evilSlots) out.oberon = false;
  if (evilOn() > evilSlots) out.mordred = false;
  if (evilOn() > evilSlots) out.morgana = false;
  if (playerCount === 5 && out.percival && !out.morgana && !out.mordred) {
    out.oberon = false;
    out.morgana = true;
  }
  return out;
}
function setAvalonOption(s, key, value) {
  const n = s.players.length;
  const cur = s.config.avalon;
  if (cur[key] === value) return false;
  const next = { ...cur, [key]: value };
  const [nGood, nEvil] = ROLE_TABLE[n] ?? [3, 2];
  if (key === "percival" && value && nGood - 1 < 1) return false;
  const evilOn = (o) => (o.morgana ? 1 : 0) + (o.mordred ? 1 : 0) + (o.oberon ? 1 : 0);
  if (value && key !== "percival" && evilOn(next) > Math.max(0, nEvil - 1)) return false;
  if (n === 5 && next.percival && !next.morgana && !next.mordred) {
    if (key === "percival") {
      next.oberon = false;
      next.morgana = true;
    } else return false;
  }
  s.config.avalon = next;
  return true;
}
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    config: { ...DEFAULT_CONFIG },
    players: [],
    leaderId: null,
    missionIndex: 0,
    stage: null,
    rejectCount: 0,
    proposedTeam: null,
    votes: {},
    missionPlays: {},
    missions: [],
    feed: [],
    winner: null,
    winReason: null,
    assassination: { marks: {}, targetId: null, hit: null },
    round: 0,
    turnEndsAt: null,
    chat: []
  };
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
var byId = (s, id) => s.players.find((p) => p.id === id);
var connectedPlayers = (s) => s.players.filter((p) => p.connected);
function nextLeaderId(s, fromId) {
  if (!s.players.length) return null;
  const idx = s.players.findIndex((p) => p.id === fromId);
  const start = idx < 0 ? 0 : idx + 1;
  for (let step = 0; step < s.players.length; step++) {
    const cand = s.players[(start + step) % s.players.length];
    if (cand) return cand.id;
  }
  return null;
}
function pushFeed(s, e) {
  s.feed = [e, ...s.feed].slice(0, 8);
}
function armClock(s) {
  s.turnEndsAt = s.config.turnSeconds > 0 ? Date.now() + s.config.turnSeconds * 1e3 : null;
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
    role: null,
    character: null,
    isBot: true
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
var CHARACTER_SIDE = {
  merlin: "resistance",
  percival: "resistance",
  servant: "resistance",
  assassin: "spy",
  morgana: "spy",
  mordred: "spy",
  oberon: "spy",
  minion: "spy"
};
function avalonDeck(playerCount, opts) {
  const o = normalizeAvalon(playerCount, opts);
  const [nGood, nEvil] = ROLE_TABLE[playerCount] ?? [0, 0];
  const good = ["merlin"];
  if (o.percival) good.push("percival");
  while (good.length < nGood) good.push("servant");
  const evil = ["assassin"];
  if (o.morgana) evil.push("morgana");
  if (o.mordred) evil.push("mordred");
  if (o.oberon) evil.push("oberon");
  while (evil.length < nEvil) evil.push("minion");
  return [...good, ...evil];
}
function startGame(s, rng = Math.random) {
  const n = s.players.length;
  const [nRes, nSpy] = ROLE_TABLE[n] ?? [0, 0];
  if (s.config.mode === "avalon") {
    s.config.avalon = normalizeAvalon(n, s.config.avalon);
    const chars = shuffle(avalonDeck(n, s.config.avalon), rng);
    s.players.forEach((p, i) => {
      p.character = chars[i] ?? "servant";
      p.role = CHARACTER_SIDE[p.character];
    });
  } else {
    const roles = shuffle([...Array(nRes).fill("resistance"), ...Array(nSpy).fill("spy")], rng);
    s.players.forEach((p, i) => {
      p.role = roles[i] ?? "resistance";
      p.character = null;
    });
  }
  s.missionIndex = 0;
  s.rejectCount = 0;
  s.proposedTeam = null;
  s.votes = {};
  s.missionPlays = {};
  s.missions = [];
  s.feed = [];
  s.winner = null;
  s.winReason = null;
  s.assassination = { marks: {}, targetId: null, hit: null };
  s.round += 1;
  s.phase = "playing";
  s.leaderId = s.players[Math.floor(rng() * s.players.length)]?.id ?? null;
  s.stage = "propose";
  armClock(s);
}
function endGame(s, winner, reason = "missions") {
  s.winner = winner;
  s.winReason = reason;
  s.phase = "results";
  s.stage = null;
  s.turnEndsAt = null;
  s.proposedTeam = null;
  s.votes = {};
  s.missionPlays = {};
  pushFeed(s, { kind: "win", winner });
}
function winsOf(s, result) {
  return s.missions.filter((m) => m.result === result).length;
}
function proposeTeam(s, player, teamIds, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "propose") return false;
  if (s.leaderId !== player.id) return false;
  const size = teamSizeFor(s.players.length, s.missionIndex);
  if (teamIds.length !== size) return false;
  if (new Set(teamIds).size !== teamIds.length) return false;
  if (teamIds.some((id) => !byId(s, id))) return false;
  s.proposedTeam = [...teamIds];
  s.votes = {};
  s.stage = "vote";
  armClock(s);
  pushFeed(s, { kind: "proposed", by: player.id, team: [...teamIds] });
  return true;
}
function vote(s, player, choice, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "vote" || !s.proposedTeam) return false;
  if (s.votes[player.id]) return false;
  if (choice !== "approve" && choice !== "reject") return false;
  s.votes[player.id] = choice;
  const voters = connectedPlayers(s);
  if (!voters.every((p) => s.votes[p.id])) return true;
  resolveVote(s, rng);
  return true;
}
function resolveVote(s, rng = Math.random) {
  const team = s.proposedTeam ?? [];
  const votes = { ...s.votes };
  const approves = Object.values(votes).filter((v) => v === "approve").length;
  const rejects = Object.values(votes).filter((v) => v === "reject").length;
  s.missions[s.missionIndex] = {
    team: [...team],
    leaderId: s.leaderId ?? "",
    votes,
    fails: null,
    result: null
  };
  s.votes = {};
  if (approves > rejects) {
    pushFeed(s, { kind: "vote-approved", by: s.leaderId ?? void 0, team: [...team], approves, rejects });
    s.stage = "mission";
    s.missionPlays = {};
    armClock(s);
    return;
  }
  pushFeed(s, { kind: "vote-rejected", by: s.leaderId ?? void 0, team: [...team], approves, rejects });
  s.rejectCount += 1;
  if (s.rejectCount >= REJECT_LIMIT) {
    endGame(s, "spies", "rejects");
    return;
  }
  s.leaderId = nextLeaderId(s, s.leaderId);
  s.proposedTeam = null;
  s.stage = "propose";
  armClock(s);
}
function playMission(s, player, card, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "mission" || !s.proposedTeam) return false;
  if (!s.proposedTeam.includes(player.id)) return false;
  if (s.missionPlays[player.id]) return false;
  if (card !== "success" && card !== "fail") return false;
  if (player.role === "resistance" && card === "fail") return false;
  s.missionPlays[player.id] = card;
  if (!s.proposedTeam.every((id) => s.missionPlays[id])) return true;
  resolveMission(s, rng);
  return true;
}
function resolveMission(s, rng = Math.random) {
  const team = s.proposedTeam ?? [];
  const fails = team.filter((id) => s.missionPlays[id] === "fail").length;
  const result = fails >= failsNeeded(s.players.length, s.missionIndex) ? "fail" : "success";
  const rec = s.missions[s.missionIndex];
  if (rec) {
    rec.fails = fails;
    rec.result = result;
  }
  s.missionPlays = {};
  s.proposedTeam = null;
  pushFeed(s, result === "success" ? { kind: "mission-success", team: [...team], fails } : { kind: "mission-fail", team: [...team], fails });
  if (winsOf(s, result) >= WIN_MISSIONS) {
    if (result === "success" && s.config.mode === "avalon") {
      s.stage = "assassination";
      s.assassination = { marks: {}, targetId: null, hit: null };
      armClock(s);
      return;
    }
    endGame(s, result === "success" ? "resistance" : "spies");
    return;
  }
  s.missionIndex += 1;
  s.rejectCount = 0;
  s.leaderId = nextLeaderId(s, s.leaderId);
  s.stage = "propose";
  armClock(s);
}
var assassinOf = (s) => s.players.find((p) => p.character === "assassin");
var merlinOf = (s) => s.players.find((p) => p.character === "merlin");
function knownEvilIds(s, me) {
  if (s.config.mode !== "avalon") {
    return me.role === "spy" ? s.players.filter((p) => p.role === "spy").map((p) => p.id) : [];
  }
  switch (me.character) {
    case "merlin":
      return s.players.filter((p) => p.role === "spy" && p.character !== "mordred").map((p) => p.id);
    case "oberon":
      return [me.id];
    case "assassin":
    case "morgana":
    case "mordred":
    case "minion":
      return s.players.filter((p) => p.role === "spy" && p.character !== "oberon").map((p) => p.id);
    default:
      return [];
  }
}
function percivalPairIds(s, me) {
  if (s.config.mode !== "avalon" || me.character !== "percival") return [];
  return s.players.filter((p) => p.character === "merlin" || p.character === "morgana").map((p) => p.id);
}
function merlinLikelihood(s) {
  const score = /* @__PURE__ */ new Map();
  const add = (id, v) => score.set(id, (score.get(id) ?? 0) + v);
  for (const p of s.players) score.set(p.id, 0);
  for (const m of s.missions) {
    if (!m || m.result === null) continue;
    if (m.result === "success") {
      for (const id of m.team) add(id, 0.6);
      add(m.leaderId, 0.4);
      for (const [id, v] of Object.entries(m.votes)) add(id, v === "approve" ? 0.5 : -0.4);
    } else {
      for (const id of m.team) add(id, -0.8);
      add(m.leaderId, -0.3);
      for (const [id, v] of Object.entries(m.votes)) add(id, v === "reject" ? 1 : -0.6);
    }
  }
  return score;
}
function autoAssassinationPick(s, rng = Math.random) {
  const assassin = assassinOf(s);
  if (!assassin) return null;
  const known = new Set(knownEvilIds(s, assassin));
  const score = merlinLikelihood(s);
  const marks = s.assassination.marks;
  const candidates = s.players.filter((p) => p.id !== assassin.id && !known.has(p.id));
  if (!candidates.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const markBoost = Object.values(marks).filter((t) => t === c.id).length * 0.8;
    const v = (score.get(c.id) ?? 0) + markBoost + rng() * 0.3;
    if (v > bestScore) {
      bestScore = v;
      best = c;
    }
  }
  return best?.id ?? null;
}
function markAssassination(s, player, targetId) {
  if (s.phase !== "playing" || s.stage !== "assassination" || s.config.mode !== "avalon") return false;
  if (player.role !== "spy") return false;
  const assassin = assassinOf(s);
  if (!assassin || targetId === assassin.id) return false;
  if (!byId(s, targetId)) return false;
  if (s.assassination.marks[player.id] === targetId) delete s.assassination.marks[player.id];
  else s.assassination.marks[player.id] = targetId;
  return true;
}
function assassinate(s, player, targetId) {
  if (s.phase !== "playing" || s.stage !== "assassination" || s.config.mode !== "avalon") return false;
  if (player.character !== "assassin") return false;
  const target = byId(s, targetId);
  if (!target || target.id === player.id) return false;
  const hit = target.character === "merlin";
  s.assassination.targetId = targetId;
  s.assassination.hit = hit;
  pushFeed(s, { kind: "assassination", by: player.id, target: targetId, hit });
  endGame(s, hit ? "spies" : "resistance", hit ? "assassination-hit" : "assassination-miss");
  return true;
}
function markVoted(s, playerId, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "vote" || !s.proposedTeam) return;
  if (s.votes[playerId]) return;
  s.votes[playerId] = "approve";
  if (connectedPlayers(s).every((p) => s.votes[p.id])) resolveVote(s, rng);
}
function markPlayed(s, playerId, rng = Math.random) {
  if (s.phase !== "playing" || s.stage !== "mission" || !s.proposedTeam) return;
  if (!s.proposedTeam.includes(playerId) || s.missionPlays[playerId]) return;
  s.missionPlays[playerId] = "success";
  if (s.proposedTeam.every((id) => s.missionPlays[id])) resolveMission(s, rng);
}
function autoStep(s, rng = Math.random) {
  if (s.phase !== "playing" || !s.stage) return;
  switch (s.stage) {
    case "propose": {
      const leader = byId(s, s.leaderId);
      if (!leader) return;
      const size = teamSizeFor(s.players.length, s.missionIndex);
      const team = [leader.id];
      const idx = s.players.findIndex((p) => p.id === leader.id);
      for (let step = 1; team.length < size && step <= s.players.length; step++) {
        const cand = s.players[(idx + step) % s.players.length];
        if (cand && !team.includes(cand.id)) team.push(cand.id);
      }
      proposeTeam(s, leader, team, rng);
      return;
    }
    case "vote": {
      for (const p of connectedPlayers(s)) {
        if (!s.votes[p.id]) s.votes[p.id] = "approve";
      }
      resolveVote(s, rng);
      return;
    }
    case "mission": {
      for (const id of s.proposedTeam ?? []) {
        if (!s.missionPlays[id]) s.missionPlays[id] = "success";
      }
      resolveMission(s, rng);
      return;
    }
    case "assassination": {
      const assassin = assassinOf(s);
      const pick = autoAssassinationPick(s, rng);
      if (assassin && pick) assassinate(s, assassin, pick);
      return;
    }
  }
}
function publicState(s) {
  const results = s.phase === "results";
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    config: s.config,
    leaderId: s.leaderId,
    missionIndex: s.missionIndex,
    stage: s.stage,
    rejectCount: s.rejectCount,
    proposedTeam: s.proposedTeam,
    /** How many have voted — never who voted what while open. */
    votesCast: Object.keys(s.votes).length,
    /** Who has voted / played (participation only, never the choice). */
    votedIds: Object.keys(s.votes),
    missionPlaysCast: Object.keys(s.missionPlays).length,
    missionPlayedIds: Object.keys(s.missionPlays),
    missions: s.missions.map((m) => ({
      team: m.team,
      leaderId: m.leaderId,
      votes: m.votes,
      fails: m.fails,
      result: m.result
    })),
    feed: s.feed,
    winner: s.winner,
    winReason: s.winReason,
    /** The Assassin steps forward publicly in the assassination stage
     *  (as at the table); the shot itself is revealed only at results.
     *  Marks and characters never ride in public state pre-results. */
    assassination: {
      assassinId: s.stage === "assassination" || results ? assassinOf(s)?.id ?? null : null,
      targetId: results ? s.assassination.targetId : null,
      hit: results ? s.assassination.hit : null
    },
    round: s.round,
    turnEndsAt: s.turnEndsAt,
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      role: results ? p.role : null,
      character: results ? p.character ?? null : null
    }))
  };
}
function privateState(s, me) {
  const avalon = s.config.mode === "avalon";
  const known = knownEvilIds(s, me);
  const evilMarks = {};
  if (avalon && me.role === "spy" && s.stage === "assassination") {
    for (const t of Object.values(s.assassination.marks)) evilMarks[t] = (evilMarks[t] ?? 0) + 1;
  }
  return {
    myRole: me.role,
    myCharacter: avalon ? me.character ?? null : null,
    /** Spies know each other (the reveal script, digital form). In
     *  Avalon this is the Evil night sight: fellow Evil except
     *  Oberon — and Oberon's own list is empty. */
    fellowSpies: me.role === "spy" ? known.filter((id) => id !== me.id) : [],
    /** Merlin's night sight: Evil except Mordred (Oberon included). */
    seenEvilIds: avalon && me.character === "merlin" ? known : [],
    /** Percival's night sight: the Merlin/Morgana pair, unlabelled. */
    percivalPair: percivalPairIds(s, me),
    evilMarks,
    myMark: s.assassination.marks[me.id] ?? null
  };
}
export {
  BOT_NAMES,
  DEFAULT_CONFIG,
  MAX_PLAYERS,
  MIN_PLAYERS,
  MISSION_COUNT,
  REJECT_LIMIT,
  ROLE_TABLE,
  TEAM_SIZES,
  WIN_MISSIONS,
  addBot,
  assassinOf,
  assassinate,
  autoAssassinationPick,
  autoStep,
  avalonDeck,
  createGame,
  defaultAvalon,
  failsNeeded,
  knownEvilIds,
  markAssassination,
  markPlayed,
  markVoted,
  merlinLikelihood,
  merlinOf,
  normalizeAvalon,
  percivalPairIds,
  playMission,
  privateState,
  proposeTeam,
  publicState,
  removeBot,
  setAvalonOption,
  shuffle,
  startGame,
  teamSizeFor,
  vote
};
