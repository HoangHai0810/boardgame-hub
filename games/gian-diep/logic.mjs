const MIN_PLAYERS = 3;
const MAX_PLAYERS = 8;
const ROUND_MINUTES = [6, 8, 12];
const ROUNDS_OPTIONS = [3, 5, 7];
const ASK_MS = 3e4;
const VOTE_MS = 3e4;
const REVEAL_MS = 3e4;
const LOCATIONS = [
  { icon: "\u{1F3D6}\uFE0F", name: { vi: "B\xE3i bi\u1EC3n", en: "Beach" }, roles: [
    { vi: "Du kh\xE1ch", en: "Tourist" },
    { vi: "C\u1EE9u h\u1ED9", en: "Lifeguard" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n d\u1EEBa", en: "Coconut seller" },
    { vi: "Th\u1EE3 l\u1EB7n", en: "Diver" },
    { vi: "Nhi\u1EBFp \u1EA3nh gia", en: "Photographer" },
    { vi: "Ch\u1EE7 qu\xE1n bar bi\u1EC3n", en: "Beach bar owner" },
    { vi: "Tr\u1EBB em ch\u01A1i c\xE1t", en: "Kid building sandcastles" }
  ] },
  { icon: "\u{1F3E5}", name: { vi: "B\u1EC7nh vi\u1EC7n", en: "Hospital" }, roles: [
    { vi: "B\xE1c s\u0129", en: "Doctor" },
    { vi: "Y t\xE1", en: "Nurse" },
    { vi: "B\u1EC7nh nh\xE2n", en: "Patient" },
    { vi: "D\u01B0\u1EE3c s\u0129", en: "Pharmacist" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi nh\xE0 b\u1EC7nh nh\xE2n", en: "Patient's family" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { icon: "\u{1F3EB}", name: { vi: "Tr\u01B0\u1EDDng h\u1ECDc", en: "School" }, roles: [
    { vi: "Gi\xE1o vi\xEAn", en: "Teacher" },
    { vi: "H\u1ECDc sinh", en: "Student" },
    { vi: "Hi\u1EC7u tr\u01B0\u1EDFng", en: "Principal" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Ph\u1EE5 huynh", en: "Parent" },
    { vi: "Th\u1EE7 th\u01B0", en: "Librarian" }
  ] },
  { icon: "\u{1F37D}\uFE0F", name: { vi: "Nh\xE0 h\xE0ng", en: "Restaurant" }, roles: [
    { vi: "\u0110\u1EA7u b\u1EBFp", en: "Chef" },
    { vi: "B\u1ED3i b\xE0n", en: "Waiter" },
    { vi: "Th\u1EF1c kh\xE1ch", en: "Diner" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Thu ng\xE2n", en: "Cashier" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0ng", en: "Delivery rider" },
    { vi: "R\u1EEDa b\xE1t", en: "Dishwasher" }
  ] },
  { icon: "\u2708\uFE0F", name: { vi: "S\xE2n bay", en: "Airport" }, roles: [
    { vi: "Phi c\xF4ng", en: "Pilot" },
    { vi: "Ti\u1EBFp vi\xEAn", en: "Flight attendant" },
    { vi: "H\xE0nh kh\xE1ch", en: "Passenger" },
    { vi: "Nh\xE2n vi\xEAn soi chi\u1EBFu", en: "Security screener" },
    { vi: "Nh\xE2n vi\xEAn m\u1EB7t \u0111\u1EA5t", en: "Ground staff" },
    { vi: "T\xE0i x\u1EBF xe \u0111\u1EA9y", en: "Cart driver" },
    { vi: "Ng\u01B0\u1EDDi \u0111\xF3n kh\xE1ch", en: "Greeter" }
  ] },
  { icon: "\u{1F686}", name: { vi: "Ga t\xE0u", en: "Train station" }, roles: [
    { vi: "L\xE1i t\xE0u", en: "Train driver" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n v\xE9", en: "Ticket seller" },
    { vi: "H\xE0nh kh\xE1ch", en: "Passenger" },
    { vi: "Nh\xE2n vi\xEAn so\xE1t v\xE9", en: "Ticket inspector" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n h\xE0ng rong", en: "Street vendor" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { icon: "\u{1F3AC}", name: { vi: "R\u1EA1p chi\u1EBFu phim", en: "Cinema" }, roles: [
    { vi: "Kh\xE1n gi\u1EA3", en: "Moviegoer" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n v\xE9", en: "Ticket seller" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n b\u1ECFng ng\xF4", en: "Popcorn seller" },
    { vi: "Ng\u01B0\u1EDDi so\xE1t v\xE9", en: "Usher" },
    { vi: "Qu\u1EA3n l\xFD r\u1EA1p", en: "Cinema manager" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Di\u1EC5n vi\xEAn", en: "Actor" }
  ] },
  { icon: "\u{1F333}", name: { vi: "C\xF4ng vi\xEAn", en: "Park" }, roles: [
    { vi: "Ng\u01B0\u1EDDi ch\u1EA1y b\u1ED9", en: "Jogger" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n kem", en: "Ice-cream seller" },
    { vi: "Ng\u01B0\u1EDDi l\xE0m v\u01B0\u1EDDn", en: "Gardener" },
    { vi: "Tr\u1EBB em ch\u01A1i \u0111\xF9a", en: "Playing kid" },
    { vi: "Ng\u01B0\u1EDDi ch\u1EE5p \u1EA3nh", en: "Photographer" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi c\xE2u c\xE1", en: "Angler" }
  ] },
  { icon: "\u{1F6D2}", name: { vi: "Si\xEAu th\u1ECB", en: "Supermarket" }, roles: [
    { vi: "Kh\xE1ch mua h\xE0ng", en: "Shopper" },
    { vi: "Thu ng\xE2n", en: "Cashier" },
    { vi: "Nh\xE2n vi\xEAn kho", en: "Warehouse staff" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0ng", en: "Delivery rider" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { icon: "\u{1F3E8}", name: { vi: "Kh\xE1ch s\u1EA1n", en: "Hotel" }, roles: [
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Kh\xE1ch l\u01B0u tr\xFA", en: "Guest" },
    { vi: "Nh\xE2n vi\xEAn d\u1ECDn ph\xF2ng", en: "Housekeeper" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "\u0110\u1EA7u b\u1EBFp", en: "Chef" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0nh l\xFD", en: "Bellhop" }
  ] },
  { icon: "\u{1F3E2}", name: { vi: "V\u0103n ph\xF2ng", en: "Office" }, roles: [
    { vi: "Gi\xE1m \u0111\u1ED1c", en: "Director" },
    { vi: "Nh\xE2n vi\xEAn k\u1EBF to\xE1n", en: "Accountant" },
    { vi: "L\u1EADp tr\xECnh vi\xEAn", en: "Programmer" },
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Th\u1EF1c t\u1EADp sinh", en: "Intern" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" }
  ] },
  { icon: "\u{1F3CB}\uFE0F", name: { vi: "Ph\xF2ng t\u1EADp gym", en: "Gym" }, roles: [
    { vi: "Hu\u1EA5n luy\u1EC7n vi\xEAn", en: "Trainer" },
    { vi: "H\u1ED9i vi\xEAn", en: "Member" },
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Nh\xE2n vi\xEAn d\u1ECDn d\u1EB9p", en: "Cleaner" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n \u0111\u1ED3 u\u1ED1ng", en: "Drinks seller" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" }
  ] }
];
const DEFAULT_CONFIG = { roundMinutes: 8, roundsTotal: 5, rolesOn: true, pointsOn: true };
function createGame(code) {
  return {
    roomCode: code,
    phase: "lobby",
    round: 1,
    config: { ...DEFAULT_CONFIG },
    players: [],
    locationIdx: null,
    spyId: null,
    roleIdx: {},
    dealerId: null,
    currentAskerId: null,
    askEndsAt: null,
    accusedOnce: [],
    roundEndsAt: null,
    roundRemainingMs: null,
    accusation: null,
    finalPhase: false,
    finalOrder: [],
    finalIdx: 0,
    finalPickEndsAt: null,
    finalVote: null,
    revealReady: [],
    revealEndsAt: null,
    roundResult: null,
    chat: [],
    feed: []
  };
}
function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const BOT_NAMES = ["An", "B\xECnh", "Chi", "D\u0169ng", "H\xE0", "Kh\xE1nh", "Linh", "Minh"];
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
    score: 0,
    roundWins: 0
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
const byId = (s, id) => s.players.find((p) => p.id === id);
const connectedPlayers = (s) => s.players.filter((p) => p.connected);
function feed(s, actorId, kind, targetId, count, text) {
  s.feed.push({ ts: Date.now(), actorId, kind, targetId, count, text });
  if (s.feed.length > 30) s.feed = s.feed.slice(-30);
}
function dealRound(s, rng = Math.random) {
  const pool = connectedPlayers(s);
  if (pool.length < MIN_PLAYERS) return;
  s.feed = [];
  s.revealEndsAt = Date.now() + REVEAL_MS;
  const prevLoc = s.locationIdx;
  let loc = Math.floor(rng() * LOCATIONS.length);
  if (LOCATIONS.length > 1 && loc === prevLoc) loc = (loc + 1) % LOCATIONS.length;
  s.locationIdx = loc;
  s.spyId = pool[Math.floor(rng() * pool.length)].id;
  const roleOrder = shuffle([0, 1, 2, 3, 4, 5, 6], rng);
  s.roleIdx = {};
  let ri = 0;
  for (const p of pool) {
    if (p.id === s.spyId) continue;
    s.roleIdx[p.id] = roleOrder[ri++ % roleOrder.length];
  }
  s.dealerId = s.dealerId && pool.some((p) => p.id === s.dealerId) ? s.dealerId : pool[0].id;
  s.currentAskerId = s.dealerId;
  s.askEndsAt = null;
  s.accusedOnce = [];
  s.roundEndsAt = null;
  s.roundRemainingMs = null;
  s.accusation = null;
  s.finalPhase = false;
  s.finalOrder = [];
  s.finalIdx = 0;
  s.finalPickEndsAt = null;
  s.finalVote = null;
  s.revealReady = [];
  s.roundResult = null;
  s.phase = "roleReveal";
  feed(s, s.dealerId, "start");
}
function startQuestioning(s) {
  if (s.phase !== "roleReveal") return;
  s.phase = "questioning";
  s.revealEndsAt = null;
  s.roundEndsAt = Date.now() + s.config.roundMinutes * 6e4;
  s.askEndsAt = Date.now() + ASK_MS;
}
function askTarget(s, asker, targetId, question) {
  if (s.phase !== "questioning" || s.finalPhase || s.accusation || s.finalVote) return false;
  if (s.currentAskerId !== asker.id || !asker.connected) return false;
  const target = byId(s, targetId);
  if (!target || target.id === asker.id || !target.connected) return false;
  s.currentAskerId = target.id;
  s.askEndsAt = Date.now() + ASK_MS;
  const q = typeof question === "string" ? question.trim().slice(0, 140) : "";
  feed(s, asker.id, "ask", target.id, void 0, q || void 0);
  return true;
}
function autoAsk(s, rng = Math.random) {
  if (s.phase !== "questioning" || s.finalPhase || s.accusation || s.finalVote) return;
  const asker = byId(s, s.currentAskerId);
  if (!asker || !asker.connected) {
    const pool = connectedPlayers(s);
    if (!pool.length) return;
    s.currentAskerId = pool[Math.floor(rng() * pool.length)].id;
    s.askEndsAt = Date.now() + ASK_MS;
    return;
  }
  const others = connectedPlayers(s).filter((p) => p.id !== asker.id);
  if (!others.length) return;
  askTarget(s, asker, others[Math.floor(rng() * others.length)].id);
}
function accuse(s, accuser, suspectId) {
  if (s.phase !== "questioning" || s.finalPhase || s.accusation || s.finalVote) return false;
  if (!accuser.connected || s.accusedOnce.includes(accuser.id)) return false;
  const suspect = byId(s, suspectId);
  if (!suspect || suspect.id === accuser.id || !suspect.connected) return false;
  s.accusedOnce.push(accuser.id);
  s.roundRemainingMs = s.roundEndsAt ? Math.max(0, s.roundEndsAt - Date.now()) : null;
  s.roundEndsAt = null;
  s.askEndsAt = null;
  s.accusation = { accuserId: accuser.id, suspectId, votes: {}, endsAt: Date.now() + VOTE_MS };
  feed(s, accuser.id, "accuse", suspectId);
  return true;
}
function eligibleVoters(s, suspectId) {
  return connectedPlayers(s).filter((p) => p.id !== suspectId);
}
function voteAccuse(s, voter, yes) {
  const a = s.accusation;
  if (!a || s.phase !== "questioning" || !voter.connected) return false;
  if (voter.id === a.suspectId || a.votes[voter.id] !== void 0) return false;
  a.votes[voter.id] = yes;
  maybeResolveAccusation(s);
  return true;
}
function resolveAccusation(s) {
  const a = s.accusation;
  if (!a) return;
  const voters = eligibleVoters(s, a.suspectId);
  const allVoted = voters.length > 0 && voters.every((p) => a.votes[p.id] !== void 0);
  const unanimous = allVoted && voters.every((p) => a.votes[p.id] === true);
  s.accusation = null;
  if (unanimous) {
    if (a.suspectId === s.spyId) endRound(s, "locals", "spy-caught", a.accuserId);
    else endRound(s, "spy", "innocent-convicted", a.accuserId);
    return;
  }
  feed(s, a.accuserId, "accuse-fail", a.suspectId);
  s.roundEndsAt = s.roundRemainingMs !== null ? Date.now() + s.roundRemainingMs : null;
  s.roundRemainingMs = null;
  s.askEndsAt = Date.now() + ASK_MS;
}
function maybeResolveAccusation(s) {
  const a = s.accusation;
  if (!a) return;
  const voters = eligibleVoters(s, a.suspectId);
  if (voters.length > 0 && voters.every((p) => a.votes[p.id] !== void 0)) resolveAccusation(s);
}
function cancelAccusation(s) {
  const a = s.accusation;
  if (!a) return;
  s.accusation = null;
  feed(s, a.accuserId, "accuse-cancel", a.suspectId);
  s.roundEndsAt = s.roundRemainingMs !== null ? Date.now() + s.roundRemainingMs : null;
  s.roundRemainingMs = null;
  s.askEndsAt = Date.now() + ASK_MS;
}
function cancelFinalVote(s) {
  const fv = s.finalVote;
  if (!fv) return;
  s.finalVote = null;
  feed(s, s.finalOrder[s.finalIdx] ?? "", "accuse-cancel", fv.suspectId);
  advanceFinal(s);
}
function spyGuess(s, spy, locationIdx) {
  if (s.phase !== "questioning" || s.accusation || s.finalVote) return false;
  if (spy.id !== s.spyId || !spy.connected) return false;
  if (locationIdx < 0 || locationIdx >= LOCATIONS.length) return false;
  if (locationIdx === s.locationIdx) endRound(s, "spy", "spy-guess-right", spy.id);
  else endRound(s, "locals", "spy-guess-wrong", spy.id);
  return true;
}
function startFinalPhase(s) {
  if (s.phase !== "questioning" || s.finalPhase) return;
  const pool = connectedPlayers(s);
  if (!pool.length) return;
  s.finalPhase = true;
  s.askEndsAt = null;
  s.roundEndsAt = null;
  s.roundRemainingMs = null;
  const dealerIdx = Math.max(0, pool.findIndex((p) => p.id === s.dealerId));
  s.finalOrder = [...pool.slice(dealerIdx), ...pool.slice(0, dealerIdx)].map((p) => p.id);
  s.finalIdx = 0;
  s.finalPickEndsAt = Date.now() + ASK_MS;
  s.finalVote = null;
  feed(s, s.dealerId ?? "", "final-start");
}
function finalPick(s, accuser, suspectId) {
  if (s.phase !== "questioning" || !s.finalPhase || s.finalVote) return false;
  if (s.finalOrder[s.finalIdx] !== accuser.id || !accuser.connected) return false;
  if (suspectId === null) {
    feed(s, accuser.id, "final-pass");
    advanceFinal(s);
    return true;
  }
  const suspect = byId(s, suspectId);
  if (!suspect || suspect.id === accuser.id || !suspect.connected) return false;
  s.finalVote = { suspectId, votes: {}, endsAt: Date.now() + VOTE_MS };
  s.finalPickEndsAt = null;
  feed(s, accuser.id, "accuse", suspectId);
  return true;
}
function finalVote(s, voter, yes) {
  const fv = s.finalVote;
  if (!fv || s.phase !== "questioning" || !voter.connected) return false;
  if (voter.id === fv.suspectId || fv.votes[voter.id] !== void 0) return false;
  fv.votes[voter.id] = yes;
  maybeResolveFinalVote(s);
  return true;
}
function resolveFinalVote(s) {
  const fv = s.finalVote;
  if (!fv) return;
  const voters = eligibleVoters(s, fv.suspectId);
  const allVoted = voters.length > 0 && voters.every((p) => fv.votes[p.id] !== void 0);
  const unanimous = allVoted && voters.every((p) => fv.votes[p.id] === true);
  const accuserId = s.finalOrder[s.finalIdx];
  s.finalVote = null;
  if (unanimous) {
    if (fv.suspectId === s.spyId) endRound(s, "locals", "spy-caught", accuserId);
    else endRound(s, "spy", "innocent-convicted", accuserId);
    return;
  }
  feed(s, accuserId, "accuse-fail", fv.suspectId);
  advanceFinal(s);
}
function maybeResolveFinalVote(s) {
  const fv = s.finalVote;
  if (!fv) return;
  const voters = eligibleVoters(s, fv.suspectId);
  if (voters.length > 0 && voters.every((p) => fv.votes[p.id] !== void 0)) resolveFinalVote(s);
}
function advanceFinal(s) {
  s.finalVote = null;
  s.finalPickEndsAt = null;
  while (true) {
    s.finalIdx++;
    if (s.finalIdx >= s.finalOrder.length) {
      endRound(s, "spy", "timeout-spy-wins");
      return;
    }
    const next = byId(s, s.finalOrder[s.finalIdx]);
    if (next && next.connected) {
      s.finalPickEndsAt = Date.now() + ASK_MS;
      return;
    }
  }
}
function endRound(s, winner, reason, accuserId) {
  const points = {};
  const award = (id, n) => {
    points[id] = (points[id] ?? 0) + n;
  };
  const pool = connectedPlayers(s);
  if (s.config.pointsOn) {
    if (reason === "spy-caught") {
      for (const p of pool) {
        if (p.id === s.spyId) continue;
        award(p.id, p.id === accuserId ? 2 : 1);
      }
    } else if (reason === "innocent-convicted" || reason === "spy-guess-right") {
      if (s.spyId && pool.some((p) => p.id === s.spyId)) award(s.spyId, 4);
    } else if (reason === "spy-guess-wrong") {
      for (const p of pool) if (p.id !== s.spyId) award(p.id, 1);
    } else if (reason === "timeout-spy-wins") {
      if (s.spyId && pool.some((p) => p.id === s.spyId)) award(s.spyId, 2);
    }
  }
  for (const [id, n] of Object.entries(points)) {
    const p = byId(s, id);
    if (p) p.score += n;
  }
  if (winner === "spy") {
    const spy = byId(s, s.spyId);
    if (spy && spy.connected) spy.roundWins++;
  } else {
    for (const p of pool) if (p.id !== s.spyId) p.roundWins++;
  }
  s.roundResult = {
    winner,
    reason,
    spyId: s.spyId ?? "",
    locationIdx: s.locationIdx ?? 0,
    accuserId,
    points,
    roles: { ...s.roleIdx }
  };
  s.dealerId = s.spyId;
  s.accusation = null;
  s.finalVote = null;
  s.askEndsAt = null;
  s.roundEndsAt = null;
  s.roundRemainingMs = null;
  s.finalPhase = false;
  s.finalOrder = [];
  s.finalIdx = 0;
  s.finalPickEndsAt = null;
  s.phase = "roundEnd";
  feed(s, s.spyId ?? "", reason === "spy-caught" ? "convict-spy" : reason === "innocent-convicted" ? "convict-innocent" : reason === "spy-guess-right" ? "guess-right" : reason === "spy-guess-wrong" ? "guess-wrong" : "timeout-spy");
}
function nextRound(s, rng = Math.random) {
  if (s.phase !== "roundEnd") return;
  if (s.round >= s.config.roundsTotal) {
    s.phase = "results";
    return;
  }
  s.round++;
  dealRound(s, rng);
}
function publicState(s) {
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    dealerId: s.dealerId,
    currentAskerId: s.currentAskerId,
    askEndsAt: s.askEndsAt,
    accusedOnce: s.accusedOnce,
    roundEndsAt: s.roundEndsAt,
    roundRemainingMs: s.roundRemainingMs,
    accusation: s.accusation ? {
      accuserId: s.accusation.accuserId,
      suspectId: s.accusation.suspectId,
      endsAt: s.accusation.endsAt,
      voted: Object.keys(s.accusation.votes),
      yes: Object.values(s.accusation.votes).filter(Boolean).length,
      no: Object.values(s.accusation.votes).filter((v) => v === false).length
    } : null,
    finalPhase: s.finalPhase,
    finalOrder: s.finalOrder,
    finalIdx: s.finalIdx,
    finalPickEndsAt: s.finalPickEndsAt,
    finalVote: s.finalVote ? {
      suspectId: s.finalVote.suspectId,
      endsAt: s.finalVote.endsAt,
      voted: Object.keys(s.finalVote.votes),
      yes: Object.values(s.finalVote.votes).filter(Boolean).length,
      no: Object.values(s.finalVote.votes).filter((v) => v === false).length
    } : null,
    revealReady: s.revealReady,
    roundResult: s.roundResult,
    chat: s.chat,
    feed: s.feed.slice(-20),
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      score: p.score,
      roundWins: p.roundWins,
      isBot: !!p.isBot
    }))
  };
}
function privateState(s, me) {
  const isSpy = s.spyId === me.id;
  const inQuestion = s.phase === "questioning";
  return {
    isSpy,
    locationIdx: isSpy ? null : s.locationIdx,
    roleIdx: isSpy ? null : s.roleIdx[me.id] ?? null,
    locations: LOCATIONS,
    canAccuse: inQuestion && !s.finalPhase && !s.accusation && !s.finalVote && !s.accusedOnce.includes(me.id) && me.connected,
    canGuess: isSpy && inQuestion && !s.accusation && !s.finalVote,
    myVote: s.accusation ? s.accusation.votes[me.id] ?? null : s.finalVote ? s.finalVote.votes[me.id] ?? null : null,
    isDealer: s.dealerId === me.id
  };
}
export {
  ASK_MS,
  BOT_NAMES,
  DEFAULT_CONFIG,
  LOCATIONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  REVEAL_MS,
  ROUNDS_OPTIONS,
  ROUND_MINUTES,
  VOTE_MS,
  accuse,
  addBot,
  advanceFinal,
  askTarget,
  autoAsk,
  cancelAccusation,
  cancelFinalVote,
  connectedPlayers,
  createGame,
  dealRound,
  endRound,
  finalPick,
  finalVote,
  maybeResolveAccusation,
  maybeResolveFinalVote,
  nextRound,
  privateState,
  publicState,
  removeBot,
  resolveAccusation,
  resolveFinalVote,
  shuffle,
  spyGuess,
  startFinalPhase,
  startQuestioning,
  voteAccuse
};
