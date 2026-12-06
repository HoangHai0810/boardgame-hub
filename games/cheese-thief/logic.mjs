// games/cheese-thief/logic.ts
var isVillager = (p) => p.role === "sleepyhead" || p.role === "fallmouse";
var MIN_PLAYERS = 4;
var MAX_PLAYERS = 8;
var HOUR_MS = 12e3;
var RECRUIT_MS = 2e4;
var DISCUSSION_MS = 12e4;
var VOTE_MS = 6e4;
function createGame(roomCode) {
  return {
    roomCode,
    phase: "lobby",
    players: [],
    currentHour: 0,
    cheeseStolen: false,
    cheeseStolenAtHour: null,
    chat: [],
    discussionEndsAt: null,
    discussionMs: DISCUSSION_MS,
    voteEndsAt: null,
    hourEndsAt: null,
    recruitEndsAt: null,
    revealEndsAt: null,
    winner: null,
    thiefId: null,
    round: 1,
    revealReady: [],
    dayReady: [],
    stolenWitnessIds: [],
    pendingFollowerChoice: null,
    recap: []
  };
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
    hasActedThisHour: false,
    hasVoted: false,
    vote: null,
    inspectedDice: null,
    peeks: [],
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
function assignRolesAndDice(state, rng = Math.random) {
  const idx = Math.floor(rng() * state.players.length);
  let fallIdx = -1;
  if (state.players.length >= 6) {
    do {
      fallIdx = Math.floor(rng() * state.players.length);
    } while (fallIdx === idx);
  }
  state.players.forEach((p, i) => {
    p.role = i === idx ? "thief" : i === fallIdx ? "fallmouse" : "sleepyhead";
    p.dice = 1 + Math.floor(rng() * 6);
    p.isFollower = false;
    p.hasActedThisHour = false;
    p.inspectedDice = null;
    p.peeks = [];
    p.vote = null;
    p.hasVoted = false;
  });
  state.cheeseStolen = false;
  state.cheeseStolenAtHour = null;
  state.currentHour = 0;
  state.winner = null;
  state.thiefId = null;
  state.revealEndsAt = null;
  state.revealReady = [];
  state.dayReady = [];
  state.stolenWitnessIds = [];
  state.pendingFollowerChoice = null;
  state.recruitEndsAt = null;
  state.recap = [];
}
function recordHour(state) {
  state.recap.push({ hour: state.currentHour, kind: "wake", ids: wakers(state).map((p) => p.id) });
}
function recruitCount(state) {
  const n = state.players.length;
  if (n >= 7) return 2;
  if (n === 6) return 1;
  return 0;
}
var followers = (state) => state.players.filter((p) => p.isFollower);
var thiefOf = (state) => state.players.find((p) => p.role === "thief");
function chooseFollower(state, thief, targetId) {
  if (thief.role !== "thief") return false;
  const target = state.players.find((p) => p.id === targetId);
  if (!target || !isVillager(target) || target.isFollower) return false;
  if (state.phase === "night" && state.pendingFollowerChoice) {
    if (!state.pendingFollowerChoice.includes(targetId)) return false;
    target.isFollower = true;
    state.pendingFollowerChoice = null;
    state.recap.push({ hour: state.currentHour, kind: "recruit", ids: [targetId] });
    return true;
  }
  if (state.phase === "recruit") {
    if (followers(state).length >= recruitCount(state)) return false;
    target.isFollower = true;
    state.recap.push({ hour: state.currentHour, kind: "recruit", ids: [targetId], afterNight: true });
    return true;
  }
  return false;
}
function autoResolveFollowerChoice(state, rng = Math.random) {
  const thief = thiefOf(state);
  if (!thief) return;
  if (state.phase === "night" && state.pendingFollowerChoice?.length) {
    const ids = state.pendingFollowerChoice;
    chooseFollower(state, thief, ids[Math.floor(rng() * ids.length)]);
  }
  if (state.phase === "recruit") {
    let need = recruitCount(state) - followers(state).length;
    const pool = state.players.filter((p) => isVillager(p) && !p.isFollower);
    while (need-- > 0 && pool.length) {
      const t = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      chooseFollower(state, thief, t.id);
    }
  }
}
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
function canSteal(state, player) {
  return state.phase === "night" && player.role === "thief" && player.dice === state.currentHour && !state.cheeseStolen;
}
function doSteal(state, player) {
  if (!canSteal(state, player)) return false;
  state.cheeseStolen = true;
  state.cheeseStolenAtHour = state.currentHour;
  player.hasActedThisHour = true;
  state.recap.push({ hour: state.currentHour, kind: "steal", ids: [player.id] });
  state.stolenWitnessIds = wakers(state).filter((p) => isVillager(p)).map((p) => p.id);
  if (state.stolenWitnessIds.length) {
    state.recap.push({ hour: state.currentHour, kind: "witness", ids: [...state.stolenWitnessIds] });
  }
  if (state.players.length === 5 && followers(state).length === 0) {
    if (state.stolenWitnessIds.length === 1) {
      const w = state.players.find((p) => p.id === state.stolenWitnessIds[0]);
      w.isFollower = true;
      state.recap.push({ hour: state.currentHour, kind: "recruit", ids: [w.id] });
    } else if (state.stolenWitnessIds.length > 1) {
      state.pendingFollowerChoice = [...state.stolenWitnessIds];
    }
  }
  return true;
}
function followerCandidates(state, player) {
  if (player.role !== "thief") return null;
  if (state.phase === "night" && state.pendingFollowerChoice) return [...state.pendingFollowerChoice];
  if (state.phase === "recruit" && followers(state).length < recruitCount(state)) {
    return state.players.filter((p) => isVillager(p) && !p.isFollower).map((p) => p.id);
  }
  return null;
}
function doInspect(state, player, targetId) {
  if (!canInspect(state, player)) return null;
  const target = state.players.find((p) => p.id === targetId);
  if (!target || target.id === player.id) return null;
  player.hasActedThisHour = true;
  player.inspectedDice = { targetId, dice: target.dice };
  player.peeks = [...(player.peeks ?? []).filter((x) => x.targetId !== targetId), { targetId, dice: target.dice }];
  state.recap.push({ hour: state.currentHour, kind: "inspect", ids: [player.id], targetId, seen: target.dice });
  return target.dice;
}
function autoInspectIdle(state, rng = Math.random) {
  if (state.phase !== "night") return false;
  const idle = state.players.find((p) => canInspect(state, p));
  if (!idle) return false;
  const others = state.players.filter((p) => p.id !== idle.id);
  if (!others.length) return false;
  const target = others[Math.floor(rng() * others.length)];
  return doInspect(state, idle, target.id) !== null;
}
function applyDefaultVotes(state, rng = Math.random) {
  if (state.phase !== "voting") return 0;
  let applied = 0;
  for (const p of state.players) {
    if (!p.connected || p.hasVoted) continue;
    const others = state.players.filter((o) => o.id !== p.id);
    if (!others.length) continue;
    const target = others[Math.floor(rng() * others.length)];
    p.vote = target.id;
    p.hasVoted = true;
    applied++;
  }
  return applied;
}
function castVote(state, player, targetId) {
  if (state.phase !== "voting" || player.hasVoted) return false;
  if (targetId === player.id) return false;
  if (!state.players.some((p) => p.id === targetId)) return false;
  player.vote = targetId;
  player.hasVoted = true;
  return true;
}
function resolveVotes(state) {
  const counts = {};
  state.players.forEach((p) => {
    counts[p.id] = 0;
  });
  state.players.forEach((p) => {
    if (p.vote) counts[p.vote] = (counts[p.vote] ?? 0) + 1;
  });
  const max = Math.max(0, ...Object.values(counts));
  const topIds = Object.keys(counts).filter((id) => counts[id] === max && max > 0);
  const thief = state.players.find((p) => p.role === "thief");
  const alreadyResolved = state.winner !== null;
  const score = (winners) => {
    if (alreadyResolved) return;
    winners.forEach((p) => {
      p.wins = (p.wins ?? 0) + 1;
    });
  };
  const fall = state.players.find((p) => p.role === "fallmouse");
  if (fall && topIds.includes(fall.id)) {
    state.winner = "fallmouse";
    state.thiefId = thief.id;
    state.phase = "results";
    score([fall]);
    return { counts, topIds, caught: false };
  }
  const caught = topIds.includes(thief.id);
  state.winner = caught ? "sleepyheads" : "thief";
  state.thiefId = thief.id;
  state.phase = "results";
  score(caught ? state.players.filter((p) => p.role === "sleepyhead" && !p.isFollower) : state.players.filter((p) => p.role === "thief" || !!p.isFollower));
  return { counts, topIds, caught };
}
function publicState(state, forPlayerId) {
  const inResults = state.phase === "results";
  return {
    roomCode: state.roomCode,
    phase: state.phase,
    round: state.round,
    currentHour: state.currentHour,
    // During night, cheese presence is only revealed privately to a waker
    // (see privateState). Publicly we reveal it from day phase onward.
    cheeseStolen: state.phase === "night" ? false : state.cheeseStolen,
    discussionEndsAt: state.discussionEndsAt,
    discussionMs: state.discussionMs,
    voteEndsAt: state.voteEndsAt,
    hourEndsAt: state.hourEndsAt,
    recruitEndsAt: state.recruitEndsAt,
    revealEndsAt: state.revealEndsAt,
    winner: state.winner,
    revealReady: state.revealReady,
    dayReady: state.dayReady,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      hasVoted: p.hasVoted,
      wins: p.wins ?? 0,
      ...inResults ? { role: p.role, dice: p.dice, vote: p.vote, isFollower: !!p.isFollower } : {}
    })),
    chat: state.chat.slice(-100),
    // The night recap contains dice values and who-did-what — results ONLY.
    recap: inResults ? state.recap : void 0,
    voteCounts: inResults ? state.players.map((p) => ({ id: p.id, count: state.players.filter((v) => v.vote === p.id).length })) : void 0,
    thiefId: inResults ? state.thiefId : void 0
  };
}
function privateState(state, player) {
  const awake = state.phase === "night" && player.dice === state.currentHour;
  const know = followerKnowledge(state, player);
  const thief = thiefOf(state);
  return {
    role: player.role ?? null,
    dice: player.dice ?? null,
    awake,
    canSteal: canSteal(state, player),
    canInspect: canInspect(state, player),
    // A waker sees whether the cheese is already gone when they wake.
    cheesePresentWhenAwake: awake ? !state.cheeseStolen : null,
    // The steal happens automatically the moment the thief's hour begins.
    // Everyone awake at that hour SEES who takes the cheese (as at the real
    // table): stealById drives the fly-to-avatar effect during that hour,
    // witnessedThiefId is what a witness remembers for the rest of the round.
    stealById: awake && state.cheeseStolenAtHour === state.currentHour && thief ? thief.id : null,
    witnessedThiefId: thief && state.stolenWitnessIds.includes(player.id) ? thief.id : null,
    fellowWakers: awake ? wakers(state).filter((p) => p.id !== player.id).map((p) => p.id) : [],
    inspected: player.inspectedDice ?? null,
    peeks: player.peeks ?? [],
    hasActedThisHour: player.hasActedThisHour,
    myVote: player.vote ?? null,
    // Follower info — strictly per the official information rules.
    isFollower: !!player.isFollower,
    knownThiefId: know.knownThiefId,
    knownFollowerIds: know.knownFollowerIds,
    followerCandidates: followerCandidates(state, player),
    followersNeeded: recruitCount(state),
    followersChosen: followers(state).length
  };
}
export {
  BOT_NAMES,
  DISCUSSION_MS,
  HOUR_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  RECRUIT_MS,
  VOTE_MS,
  addBot,
  applyDefaultVotes,
  assignRolesAndDice,
  autoInspectIdle,
  autoResolveFollowerChoice,
  canInspect,
  canSteal,
  castVote,
  chooseFollower,
  createGame,
  doInspect,
  doSteal,
  followerCandidates,
  followerKnowledge,
  followers,
  isVillager,
  privateState,
  publicState,
  recordHour,
  recruitCount,
  removeBot,
  resolveVotes,
  thiefOf,
  wakers
};
