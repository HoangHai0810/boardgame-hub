// games/meo-no/logic.ts
function reinsertPositions(s) {
  const n = s.deck.length;
  const mid = Math.max(1, Math.ceil(n / 2));
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const push = (pos, label) => {
    if (pos < 1 || pos > n + 1 || seen.has(pos)) return;
    seen.add(pos);
    out.push({ pos, label });
  };
  push(1, "Tr\xEAn c\xF9ng");
  push(2, "L\xE1 th\u1EE9 2");
  push(3, "L\xE1 th\u1EE9 3");
  push(mid, "Gi\u1EEFa ch\u1ED3ng");
  push(n + 1, "D\u01B0\u1EDBi \u0111\xE1y");
  return out;
}

// games/meo-no/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
var ACTION_KINDS = ["skip", "shuffle", "peek", "attack", "favor"];
function botFreeToAct(s, bot) {
  return s.phase === "playing" && s.turn === bot.id && bot.alive && !s.pendingAction && !s.pendingExplode && !s.pendingReinsert && !s.pendingFavor;
}
function botPair(s, bot) {
  const byVariant = /* @__PURE__ */ new Map();
  for (const c of bot.hand) {
    if (c.kind !== "cat" || !c.variant) continue;
    const list = byVariant.get(c.variant) ?? [];
    list.push(c.id);
    byVariant.set(c.variant, list);
  }
  for (const ids of byVariant.values()) if (ids.length >= 2) return { cardId: ids[0], cardId2: ids[1] };
  return null;
}
function botFavorTarget(s, bot, rng = Math.random) {
  const opts = s.players.filter((p) => p.id !== bot.id && p.alive && p.hand.length > 0);
  return pick(opts, rng)?.id ?? null;
}
function botFavorGiveCardId(s, bot, rng = Math.random) {
  return pick(bot.hand, rng)?.id ?? null;
}
function botChooseAction(s, bot, rng = Math.random) {
  if (!botFreeToAct(s, bot)) return null;
  const playable = bot.hand.filter((c) => ACTION_KINDS.includes(c.kind));
  if (!playable.length) return null;
  if (s.debt > 0) {
    const attack = playable.find((c) => c.kind === "attack");
    if (attack && rng() < 0.6) return { cardId: attack.id };
    const skip = playable.find((c) => c.kind === "skip");
    if (skip && rng() < 0.5) return { cardId: skip.id };
    return null;
  }
  const pair = botPair(s, bot);
  if (pair) {
    const victim = pick(s.players.filter((p) => p.id !== bot.id && p.alive && p.hand.length > 0), rng);
    if (victim && rng() < 0.5) return { ...pair, targetId: victim.id };
  }
  if (rng() >= 0.35) return null;
  const card = pick(playable, rng);
  if (!card) return null;
  if (card.kind === "favor") {
    const targetId = botFavorTarget(s, bot, rng);
    if (!targetId) return null;
    return { cardId: card.id, targetId };
  }
  return { cardId: card.id };
}
function botShouldNope(s, bot, rng = Math.random) {
  const pa = s.pendingAction;
  if (!pa || s.phase !== "playing" || !bot.alive) return false;
  if (pa.nopes.length === 0 && bot.id === pa.actorId) return false;
  if (pa.nopes.length > 0 && bot.id === pa.nopes[pa.nopes.length - 1]) return false;
  if (!bot.hand.some((c) => c.kind === "nope")) return false;
  return rng() < 0.15;
}
function botReinsertPos(s, rng = Math.random) {
  return pick(reinsertPositions(s), rng)?.pos ?? null;
}
export {
  botChooseAction,
  botFavorGiveCardId,
  botFavorTarget,
  botPair,
  botReinsertPos,
  botShouldNope
};
