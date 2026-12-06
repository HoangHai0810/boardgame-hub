// games/uno/logic.ts
var COLORS = ["red", "yellow", "green", "blue"];
var topCard = (s) => s.discard.length ? s.discard[s.discard.length - 1] : null;
function isPlayable(card, top, currentColor) {
  if (card.color === "wild") return true;
  if (!top) return true;
  if (card.color === currentColor) return true;
  if (card.kind === "number" && top.kind === "number" && card.value === top.value) return true;
  if (card.kind !== "number" && card.kind === top.kind) return true;
  return false;
}
function canPlayCard(s, card) {
  if (!isPlayable(card, topCard(s), s.currentColor)) return false;
  if (s.drawDebt > 0 && card.kind !== "draw2" && card.kind !== "wild4") return false;
  return true;
}

// games/uno/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
function botChooseColor(hand, rng = Math.random) {
  const count = /* @__PURE__ */ new Map();
  for (const c of hand) {
    if (c.color === "wild") continue;
    count.set(c.color, (count.get(c.color) ?? 0) + 1);
  }
  let best = 0;
  for (const n of count.values()) best = Math.max(best, n);
  const leaders = [...count.entries()].filter(([, n]) => n === best).map(([c]) => c);
  return pick(leaders, rng) ?? COLORS[Math.floor(rng() * COLORS.length)];
}
function botPickCard(s, bot, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== bot.id) return null;
  if (s.pendingDraw4 || s.colorPickPending) return null;
  let playable = bot.hand.filter((c) => canPlayCard(s, c));
  if (s.turnDrawn && s.drawnCardId) playable = playable.filter((c) => c.id === s.drawnCardId);
  if (!playable.length) return null;
  const tier = (c) => c.kind === "skip" || c.kind === "reverse" || c.kind === "draw2" ? 3 : c.kind === "number" ? 2 : c.kind === "wild" ? 1 : 0;
  let best = -1;
  for (const c of playable) best = Math.max(best, tier(c));
  const top = playable.filter((c) => tier(c) === best);
  const card = pick(top, rng);
  if (card.kind === "wild" || card.kind === "wild4") {
    const rest = bot.hand.filter((c) => c.id !== card.id);
    return { cardId: card.id, color: botChooseColor(rest, rng) };
  }
  return { cardId: card.id };
}
function botShouldChallenge(rng = Math.random) {
  return rng() < 0.3;
}
function botCatchTarget(s, bot) {
  if (!s.config.mustCallUno) return null;
  if (s.phase !== "playing" || !s.unoPending || s.unoPending === bot.id) return null;
  return s.unoPending;
}
export {
  botCatchTarget,
  botChooseColor,
  botPickCard,
  botShouldChallenge
};
