// games/the-resistance/logic.ts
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

// games/the-resistance/bots.ts
function suspicionScores(s) {
  const score = /* @__PURE__ */ new Map();
  const add = (id, v) => score.set(id, (score.get(id) ?? 0) + v);
  for (const p of s.players) score.set(p.id, 0);
  for (const m of s.missions) {
    if (!m || m.result === null) continue;
    if (m.result === "fail") {
      const w = 2.4 / Math.max(1, m.team.length - (m.fails ?? 1) + 1);
      for (const id of m.team) add(id, w);
      add(m.leaderId, 0.4);
      for (const [id, v] of Object.entries(m.votes)) if (v === "approve") add(id, 0.3);
    } else {
      for (const id of m.team) add(id, -0.8);
      for (const [id, v] of Object.entries(m.votes)) if (v === "reject") add(id, 0.2);
    }
  }
  return score;
}
var winsOf = (s, r) => s.missions.filter((m) => m?.result === r).length;
var knownEvil = (s, bot) => new Set(knownEvilIds(s, bot));
function percivalSuspect(s, bot) {
  const pair = percivalPairIds(s, bot);
  if (pair.length !== 2) return null;
  const score = suspicionScores(s);
  const [a, b] = pair;
  const gap = (score.get(a) ?? 0) - (score.get(b) ?? 0);
  if (Math.abs(gap) < 0.8) return null;
  return gap > 0 ? a : b;
}
function distrusted(s, bot) {
  const set = knownEvil(s, bot);
  const suspect = percivalSuspect(s, bot);
  if (suspect) set.add(suspect);
  return set;
}
function byTrust(s, bot, rng) {
  const score = suspicionScores(s);
  return [...s.players].sort((a, b) => {
    const sa = (score.get(a.id) ?? 0) + rng() * 0.35;
    const sb = (score.get(b.id) ?? 0) + rng() * 0.35;
    return sa - sb;
  });
}
function botProposeTeam(s, bot, rng = Math.random) {
  const size = teamSizeFor(s.players.length, s.missionIndex);
  const trusted = byTrust(s, bot, rng).filter((p) => p.id !== bot.id);
  if (bot.role === "spy") {
    const evil = knownEvil(s, bot);
    const clean = trusted.filter((p) => !evil.has(p.id));
    const team = [bot.id, ...clean.slice(0, size - 1).map((p) => p.id)];
    if (s.missionIndex === 0 && winsOf(s, "success") === 0 && rng() < 0.25) {
      return clean.slice(0, size).map((p) => p.id);
    }
    return team;
  }
  const bad = distrusted(s, bot);
  const pool = trusted.filter((p) => !bad.has(p.id));
  const fill = pool.length >= size - 1 ? pool : [...pool, ...trusted.filter((p) => bad.has(p.id))];
  return [bot.id, ...fill.slice(0, size - 1).map((p) => p.id)];
}
function botVote(s, bot, rng = Math.random) {
  const team = s.proposedTeam ?? [];
  if (bot.role === "spy") {
    const evil = knownEvil(s, bot);
    const spyAboard = team.some((id) => evil.has(id));
    if (bot.character === "oberon") {
      if (team.includes(bot.id)) return "approve";
      if (s.rejectCount >= 4) return rng() < 0.7 ? "reject" : "approve";
      return rng() < 0.55 ? "approve" : "reject";
    }
    if (spyAboard) {
      if (bot.character === "morgana" && !team.includes(bot.id)) return rng() < 0.55 ? "approve" : "reject";
      return rng() < 0.92 ? "approve" : "reject";
    }
    if (s.rejectCount >= 4) return rng() < 0.75 ? "reject" : "approve";
    return rng() < 0.62 ? "reject" : "approve";
  }
  if (s.rejectCount >= 4) return "approve";
  const bad = distrusted(s, bot);
  const badAboard = team.filter((id) => bad.has(id) && id !== bot.id);
  if (badAboard.length) {
    if (bot.character === "merlin") {
      const score2 = suspicionScores(s);
      const lowProfile = badAboard.every((id) => (score2.get(id) ?? 0) < 0.6);
      if (s.missionIndex === 0 && badAboard.length === 1 && lowProfile && rng() < 0.45) return "approve";
      if (s.rejectCount >= 3 && rng() < 0.35) return "approve";
      return rng() < 0.8 ? "reject" : "approve";
    }
    return "reject";
  }
  const score = suspicionScores(s);
  const others = team.filter((id) => id !== bot.id);
  const worst = Math.max(0, ...others.map((id) => score.get(id) ?? 0));
  const sum = others.reduce((a, id) => a + Math.max(0, score.get(id) ?? 0), 0);
  if (worst >= 2.2) return "reject";
  const bar = 2.6 + s.rejectCount * 0.5;
  if (sum > bar) return "reject";
  if (team.includes(bot.id)) return "approve";
  return rng() < 0.85 ? "approve" : "reject";
}
function botMissionCard(s, bot, rng = Math.random) {
  if (bot.role !== "spy") return "success";
  const team = s.proposedTeam ?? [];
  const evil = knownEvil(s, bot);
  const spiesAboard = team.filter((id) => evil.has(id));
  const needed = failsNeeded(s.players.length, s.missionIndex);
  if (needed >= 2) return spiesAboard.length >= 2 ? "fail" : "success";
  if (spiesAboard.length >= 2) {
    const firstSpy = s.players.find((p2) => spiesAboard.includes(p2.id));
    return firstSpy?.id === bot.id ? "fail" : "success";
  }
  if (winsOf(s, "success") >= 2) return "fail";
  if (winsOf(s, "fail") >= 2) return rng() < 0.9 ? "fail" : "success";
  const p = s.missionIndex === 0 ? 0.68 : 0.8;
  return rng() < p ? "fail" : "success";
}
function botAssassinationMark(s, bot, rng = Math.random) {
  if (bot.role !== "spy" || s.stage !== "assassination") return null;
  const known = knownEvil(s, bot);
  const score = merlinLikelihood(s);
  const assassinId = s.players.find((p) => p.character === "assassin")?.id;
  const candidates = s.players.filter((p) => p.id !== bot.id && !known.has(p.id) && p.id !== assassinId);
  if (!candidates.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const v = (score.get(c.id) ?? 0) + rng() * 0.4;
    if (v > bestScore) {
      bestScore = v;
      best = c;
    }
  }
  return best?.id ?? null;
}
function botAssassinate(s, bot, rng = Math.random) {
  if (bot.character !== "assassin" || s.stage !== "assassination") return null;
  const known = knownEvil(s, bot);
  const score = merlinLikelihood(s);
  const candidates = s.players.filter((p) => p.id !== bot.id && !known.has(p.id));
  if (!candidates.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const markBoost = Object.values(s.assassination.marks).filter((t) => t === c.id).length * 0.8;
    const v = (score.get(c.id) ?? 0) + markBoost + rng() * 0.9;
    if (v > bestScore) {
      bestScore = v;
      best = c;
    }
  }
  return best?.id ?? null;
}
export {
  botAssassinate,
  botAssassinationMark,
  botMissionCard,
  botProposeTeam,
  botVote,
  suspicionScores
};
