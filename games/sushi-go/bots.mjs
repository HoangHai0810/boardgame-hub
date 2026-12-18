// games/sushi-go/logic.ts
var isNigiri = (k) => k === "salmon" || k === "squid" || k === "egg";
var nigiriValue = (k) => k === "squid" ? 3 : k === "salmon" ? 2 : 1;
var makiIcons = (k) => k === "maki1" ? 1 : k === "maki2" ? 2 : k === "maki3" ? 3 : 0;
var DUMPLING_POINTS = [0, 1, 3, 6, 10, 15];
function unusedWasabi(p) {
  return p.tableau.filter((c) => c.kind === "wasabi").length - p.dipped.length;
}
function hasChopsticks(p) {
  return p.tableau.some((c) => c.kind === "chopsticks");
}
function passDirection(s) {
  return s.round === 2 && s.config.passRightRound2 ? "right" : "left";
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
function tableauGain(bot, card) {
  const before = scoreTableau(bot);
  const sim = {
    ...bot,
    tableau: [...bot.tableau, card],
    dipped: isNigiri(card.kind) && unusedWasabi(bot) > 0 ? [...bot.dipped, card.id] : bot.dipped
  };
  const after = scoreTableau(sim);
  return after.tempura + after.sashimi + after.dumpling + after.nigiri - (before.tempura + before.sashimi + before.dumpling + before.nigiri);
}
export {
  botPick,
  cardValue,
  tableauGain
};
