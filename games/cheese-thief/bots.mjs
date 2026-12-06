// games/cheese-thief/logic.ts
var isVillager = (p) => p.role === "sleepyhead" || p.role === "fallmouse";
function recruitCount(state) {
  const n = state.players.length;
  if (n >= 7) return 2;
  if (n === 6) return 1;
  return 0;
}
var followers = (state) => state.players.filter((p) => p.isFollower);
var thiefOf = (state) => state.players.find((p) => p.role === "thief");
function followerKnowledge(state, player) {
  const n = state.players.length;
  const thief = thiefOf(state);
  const fols = followers(state);
  let knownThiefId = null;
  let knownFollowerIds = [];
  if (!thief || fols.length === 0) return { knownThiefId, knownFollowerIds };
  if (player.role === "thief") {
    knownFollowerIds = fols.map((f) => f.id);
  } else if (player.isFollower) {
    if (n === 7 || n === 8) knownFollowerIds = fols.filter((f) => f.id !== player.id).map((f) => f.id);
    else {
      knownThiefId = thief.id;
      knownFollowerIds = fols.filter((f) => f.id !== player.id).map((f) => f.id);
    }
  } else if (n === 5 && state.stolenWitnessIds.includes(player.id)) {
    knownFollowerIds = fols.map((f) => f.id);
  }
  return { knownThiefId, knownFollowerIds };
}
function wakers(state, hour = state.currentHour) {
  return state.players.filter((p) => p.dice === hour);
}
function canInspect(state, player) {
  if (state.phase !== "night" || !isVillager(player)) return false;
  if (player.dice !== state.currentHour || player.hasActedThisHour) return false;
  return wakers(state).length === 1;
}
function followerCandidates(state, player) {
  if (player.role !== "thief") return null;
  if (state.phase === "night" && state.pendingFollowerChoice) return [...state.pendingFollowerChoice];
  if (state.phase === "recruit" && followers(state).length < recruitCount(state)) {
    return state.players.filter((p) => isVillager(p) && !p.isFollower).map((p) => p.id);
  }
  return null;
}

// games/cheese-thief/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
function botInspectTarget(s, bot, rng = Math.random) {
  if (!canInspect(s, bot)) return null;
  const seen = new Set((bot.peeks ?? []).map((x) => x.targetId));
  const fresh = s.players.filter((p) => p.id !== bot.id && !seen.has(p.id));
  const opts = fresh.length ? fresh : s.players.filter((p) => p.id !== bot.id);
  return pick(opts, rng)?.id ?? null;
}
function botFollowerPick(s, bot, rng = Math.random) {
  if (bot.role !== "thief") return null;
  const cands = followerCandidates(s, bot);
  if (!cands?.length) return null;
  const opts = s.players.filter((p) => cands.includes(p.id));
  return pick(opts, rng)?.id ?? null;
}
function botKnownThiefId(s, bot) {
  if (bot.role === "thief") return bot.id;
  const know = followerKnowledge(s, bot);
  if (know.knownThiefId) return know.knownThiefId;
  if (s.stolenWitnessIds.includes(bot.id)) return thiefOf(s)?.id ?? null;
  return null;
}
function botVote(s, bot, rng = Math.random) {
  const others = s.players.filter((p) => p.id !== bot.id);
  if (!others.length) return null;
  const thiefId = botKnownThiefId(s, bot);
  const know = followerKnowledge(s, bot);
  const ownSide = /* @__PURE__ */ new Set([bot.id, ...bot.role === "thief" ? know.knownFollowerIds : []]);
  if (bot.role === "thief" || bot.isFollower) {
    const prey = others.filter((p) => !ownSide.has(p.id) && p.id !== thiefId && !know.knownFollowerIds.includes(p.id));
    if (prey.length) return pick(prey, rng)?.id ?? null;
    const fallback = others.filter((p) => p.id !== thiefId);
    return pick(fallback.length ? fallback : others, rng)?.id ?? null;
  }
  if (thiefId) return thiefId;
  return pick(others, rng)?.id ?? null;
}
export {
  botFollowerPick,
  botInspectTarget,
  botVote
};
