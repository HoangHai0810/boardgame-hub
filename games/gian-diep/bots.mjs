// games/gian-diep/logic.ts
var LOCATIONS = [
  { name: { vi: "B\xE3i bi\u1EC3n", en: "Beach" }, roles: [
    { vi: "Du kh\xE1ch", en: "Tourist" },
    { vi: "C\u1EE9u h\u1ED9", en: "Lifeguard" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n d\u1EEBa", en: "Coconut seller" },
    { vi: "Th\u1EE3 l\u1EB7n", en: "Diver" },
    { vi: "Nhi\u1EBFp \u1EA3nh gia", en: "Photographer" },
    { vi: "Ch\u1EE7 qu\xE1n bar bi\u1EC3n", en: "Beach bar owner" },
    { vi: "Tr\u1EBB em ch\u01A1i c\xE1t", en: "Kid building sandcastles" }
  ] },
  { name: { vi: "B\u1EC7nh vi\u1EC7n", en: "Hospital" }, roles: [
    { vi: "B\xE1c s\u0129", en: "Doctor" },
    { vi: "Y t\xE1", en: "Nurse" },
    { vi: "B\u1EC7nh nh\xE2n", en: "Patient" },
    { vi: "D\u01B0\u1EE3c s\u0129", en: "Pharmacist" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi nh\xE0 b\u1EC7nh nh\xE2n", en: "Patient's family" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { name: { vi: "Tr\u01B0\u1EDDng h\u1ECDc", en: "School" }, roles: [
    { vi: "Gi\xE1o vi\xEAn", en: "Teacher" },
    { vi: "H\u1ECDc sinh", en: "Student" },
    { vi: "Hi\u1EC7u tr\u01B0\u1EDFng", en: "Principal" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Ph\u1EE5 huynh", en: "Parent" },
    { vi: "Th\u1EE7 th\u01B0", en: "Librarian" }
  ] },
  { name: { vi: "Nh\xE0 h\xE0ng", en: "Restaurant" }, roles: [
    { vi: "\u0110\u1EA7u b\u1EBFp", en: "Chef" },
    { vi: "B\u1ED3i b\xE0n", en: "Waiter" },
    { vi: "Th\u1EF1c kh\xE1ch", en: "Diner" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Thu ng\xE2n", en: "Cashier" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0ng", en: "Delivery rider" },
    { vi: "R\u1EEDa b\xE1t", en: "Dishwasher" }
  ] },
  { name: { vi: "S\xE2n bay", en: "Airport" }, roles: [
    { vi: "Phi c\xF4ng", en: "Pilot" },
    { vi: "Ti\u1EBFp vi\xEAn", en: "Flight attendant" },
    { vi: "H\xE0nh kh\xE1ch", en: "Passenger" },
    { vi: "Nh\xE2n vi\xEAn soi chi\u1EBFu", en: "Security screener" },
    { vi: "Nh\xE2n vi\xEAn m\u1EB7t \u0111\u1EA5t", en: "Ground staff" },
    { vi: "T\xE0i x\u1EBF xe \u0111\u1EA9y", en: "Cart driver" },
    { vi: "Ng\u01B0\u1EDDi \u0111\xF3n kh\xE1ch", en: "Greeter" }
  ] },
  { name: { vi: "Ga t\xE0u", en: "Train station" }, roles: [
    { vi: "L\xE1i t\xE0u", en: "Train driver" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n v\xE9", en: "Ticket seller" },
    { vi: "H\xE0nh kh\xE1ch", en: "Passenger" },
    { vi: "Nh\xE2n vi\xEAn so\xE1t v\xE9", en: "Ticket inspector" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n h\xE0ng rong", en: "Street vendor" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { name: { vi: "R\u1EA1p chi\u1EBFu phim", en: "Cinema" }, roles: [
    { vi: "Kh\xE1n gi\u1EA3", en: "Moviegoer" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n v\xE9", en: "Ticket seller" },
    { vi: "Nh\xE2n vi\xEAn b\xE1n b\u1ECFng ng\xF4", en: "Popcorn seller" },
    { vi: "Ng\u01B0\u1EDDi so\xE1t v\xE9", en: "Usher" },
    { vi: "Qu\u1EA3n l\xFD r\u1EA1p", en: "Cinema manager" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Di\u1EC5n vi\xEAn", en: "Actor" }
  ] },
  { name: { vi: "C\xF4ng vi\xEAn", en: "Park" }, roles: [
    { vi: "Ng\u01B0\u1EDDi ch\u1EA1y b\u1ED9", en: "Jogger" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n kem", en: "Ice-cream seller" },
    { vi: "Ng\u01B0\u1EDDi l\xE0m v\u01B0\u1EDDn", en: "Gardener" },
    { vi: "Tr\u1EBB em ch\u01A1i \u0111\xF9a", en: "Playing kid" },
    { vi: "Ng\u01B0\u1EDDi ch\u1EE5p \u1EA3nh", en: "Photographer" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi c\xE2u c\xE1", en: "Angler" }
  ] },
  { name: { vi: "Si\xEAu th\u1ECB", en: "Supermarket" }, roles: [
    { vi: "Kh\xE1ch mua h\xE0ng", en: "Shopper" },
    { vi: "Thu ng\xE2n", en: "Cashier" },
    { vi: "Nh\xE2n vi\xEAn kho", en: "Warehouse staff" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0ng", en: "Delivery rider" },
    { vi: "Lao c\xF4ng", en: "Cleaner" }
  ] },
  { name: { vi: "Kh\xE1ch s\u1EA1n", en: "Hotel" }, roles: [
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Kh\xE1ch l\u01B0u tr\xFA", en: "Guest" },
    { vi: "Nh\xE2n vi\xEAn d\u1ECDn ph\xF2ng", en: "Housekeeper" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "\u0110\u1EA7u b\u1EBFp", en: "Chef" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" },
    { vi: "Ng\u01B0\u1EDDi giao h\xE0nh l\xFD", en: "Bellhop" }
  ] },
  { name: { vi: "V\u0103n ph\xF2ng", en: "Office" }, roles: [
    { vi: "Gi\xE1m \u0111\u1ED1c", en: "Director" },
    { vi: "Nh\xE2n vi\xEAn k\u1EBF to\xE1n", en: "Accountant" },
    { vi: "L\u1EADp tr\xECnh vi\xEAn", en: "Programmer" },
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Lao c\xF4ng", en: "Cleaner" },
    { vi: "Th\u1EF1c t\u1EADp sinh", en: "Intern" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" }
  ] },
  { name: { vi: "Ph\xF2ng t\u1EADp gym", en: "Gym" }, roles: [
    { vi: "Hu\u1EA5n luy\u1EC7n vi\xEAn", en: "Trainer" },
    { vi: "H\u1ED9i vi\xEAn", en: "Member" },
    { vi: "L\u1EC5 t\xE2n", en: "Receptionist" },
    { vi: "Nh\xE2n vi\xEAn d\u1ECDn d\u1EB9p", en: "Cleaner" },
    { vi: "Qu\u1EA3n l\xFD", en: "Manager" },
    { vi: "Ng\u01B0\u1EDDi b\xE1n \u0111\u1ED3 u\u1ED1ng", en: "Drinks seller" },
    { vi: "B\u1EA3o v\u1EC7", en: "Security guard" }
  ] }
];
var connectedPlayers = (s) => s.players.filter((p) => p.connected);

// games/gian-diep/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
var BOT_QUESTIONS = [
  "Ch\u1ED7 n\xE0y th\u01B0\u1EDDng \u0111\xF4ng ng\u01B0\u1EDDi kh\xF4ng?",
  "\u1EDE \u0111\xE2y ng\u01B0\u1EDDi ta l\xE0m vi\u1EC7c g\xEC l\xE0 ch\xEDnh?",
  "Ch\u1ED7 n\xE0y \u1ED3n \xE0o hay y\xEAn t\u0129nh?",
  "B\u1EA1n hay t\u1EDBi ch\u1ED7 n\xE0y v\xE0o l\xFAc n\xE0o trong ng\xE0y?",
  "\u1EDE \u0111\xE2y c\xF3 c\u1EA7n m\u1EB7c \u0111\u1ED3 \u0111\u1EB7c bi\u1EC7t g\xEC kh\xF4ng?",
  "Ch\u1ED7 n\xE0y c\xF3 m\xF9i g\xEC \u0111\u1EB7c tr\u01B0ng kh\xF4ng?",
  "Ng\u01B0\u1EDDi \u1EDF \u0111\xE2y th\u01B0\u1EDDng mang theo th\u1EE9 g\xEC?",
  "Ch\u1ED7 n\xE0y m\u1EDF c\u1EEDa c\u1EA3 ng\xE0y hay ch\u1EC9 m\u1ED9t l\xFAc th\xF4i?"
];
var BOT_ANSWERS = [
  "C\u0169ng b\xECnh th\u01B0\u1EDDng th\xF4i, tu\u1EF3 l\xFAc.",
  "Ch\u1EAFc l\xE0 ai c\u0169ng t\u1EEBng t\u1EDBi m\u1ED9t l\u1EA7n r\u1ED3i.",
  "T\xF4i th\u1EA5y c\u0169ng gi\u1ED1ng m\u1ECDi ch\u1ED7 kh\xE1c th\xF4i.",
  "Kh\xF3 n\xF3i l\u1EAFm, \u0111\u1EC3 t\xF4i ngh\u0129 \u0111\xE3\u2026",
  "C\u0169ng \u0111\xF4ng, nh\u01B0ng kh\xF4ng chen ch\xFAc l\u1EAFm.",
  "T\xF4i hay \u0111i bu\u1ED5i s\xE1ng, l\xFAc \u0111\xF3 d\u1EC5 ch\u1ECBu nh\u1EA5t.",
  "C\xF3 nhi\u1EC1u ng\u01B0\u1EDDi ra v\xE0o l\u1EAFm.",
  "Tu\u1EF3 h\xF4m, h\xF4m th\xEC \u1ED3n, h\xF4m th\xEC v\u1EAFng."
];
function botPickQuestion(rng = Math.random) {
  return pick(BOT_QUESTIONS, rng) ?? BOT_QUESTIONS[0];
}
function botPickAnswer(rng = Math.random) {
  return pick(BOT_ANSWERS, rng) ?? BOT_ANSWERS[0];
}
function botAskTarget(s, bot, rng = Math.random) {
  const others = connectedPlayers(s).filter((p) => p.id !== bot.id);
  return pick(others, rng)?.id ?? null;
}
var BOT_ACCUSE_CHANCE = 0.08;
function botShouldAccuse(s, bot, rng = Math.random) {
  if (s.phase !== "questioning" || s.finalPhase || s.accusation || s.finalVote) return null;
  if (!bot.connected || s.accusedOnce.includes(bot.id)) return null;
  if (rng() >= BOT_ACCUSE_CHANCE) return null;
  const others = connectedPlayers(s).filter((p) => p.id !== bot.id);
  return pick(others, rng)?.id ?? null;
}
function botVoteYes(s, bot, rng = Math.random, isFinal = false) {
  return isFinal ? rng() < 0.5 : rng() < 0.25;
}
function botSpyGuessLocation(rng = Math.random) {
  return Math.floor(rng() * LOCATIONS.length);
}
function botFinalPick(s, bot, rng = Math.random) {
  if (s.phase !== "questioning" || !s.finalPhase || s.finalVote) return null;
  if (s.finalOrder[s.finalIdx] !== bot.id || !bot.connected) return null;
  if (rng() < 0.5) return null;
  const others = connectedPlayers(s).filter((p) => p.id !== bot.id);
  return pick(others, rng)?.id ?? null;
}
export {
  BOT_ACCUSE_CHANCE,
  BOT_ANSWERS,
  BOT_QUESTIONS,
  botAskTarget,
  botFinalPick,
  botPickAnswer,
  botPickQuestion,
  botShouldAccuse,
  botSpyGuessLocation,
  botVoteYes
};
