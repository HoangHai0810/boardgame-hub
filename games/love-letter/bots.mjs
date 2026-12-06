// games/love-letter/logic.ts
var GUESSABLE = ["spy", "priest", "baron", "handmaid", "prince", "chancellor", "king", "countess", "princess"];
var byId = (s, id) => s.players.find((p) => p.id === id);
var alive = (s) => s.players.filter((p) => p.inRound);
function legalPlays(s, player) {
  const kinds = player.hand.map((c) => c.kind);
  if (kinds.includes("countess") && (kinds.includes("king") || kinds.includes("prince"))) {
    return player.hand.filter((c) => c.kind === "countess");
  }
  return [...player.hand];
}
function validTargets(s, actor, type) {
  return s.players.filter((p) => {
    if (!p.inRound || p.protected) return false;
    if (p.id === actor.id) return type === "prince";
    return true;
  });
}
function beginTurn(s, player) {
  s.turn = player.id;
  player.protected = false;
  const c = s.deck.pop();
  if (c) player.hand.push(c);
  s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
}
function advanceTurn(s) {
  const order = s.players.filter((p) => p.inRound && p.connected);
  if (!order.length) {
    s.turn = null;
    s.turnEndsAt = null;
    return;
  }
  let idx = order.findIndex((p) => p.id === s.turn);
  if (idx < 0) idx = 0;
  else idx = (idx + 1) % order.length;
  beginTurn(s, order[idx]);
}
function knockOut(s, player) {
  player.inRound = false;
  player.protected = false;
  if (player.hand.length) {
    player.discardPile.push(...player.hand);
    player.hand = [];
  }
  for (const viewerId of Object.keys(s.seenHands)) {
    if (s.seenHands[viewerId].targetId === player.id) delete s.seenHands[viewerId];
  }
}
function clearPeeksOn(s, targetId) {
  for (const viewerId of Object.keys(s.seenHands)) {
    if (s.seenHands[viewerId].targetId === targetId) delete s.seenHands[viewerId];
  }
}
function endTurn(s, rng = Math.random) {
  s.pendingAction = null;
  const alivePlayers = alive(s);
  if (alivePlayers.length === 1) {
    const w = alivePlayers[0];
    const hands = {};
    if (w.hand[0]) hands[w.id] = w.hand[0];
    finishRound(s, [w.id], { reason: "last-standing", hands }, rng);
    return;
  }
  if (s.deck.length === 0) {
    const best = Math.max(...alivePlayers.map((p) => p.hand[0]?.value ?? -1));
    const handTied = alivePlayers.filter((p) => (p.hand[0]?.value ?? -1) === best);
    const discardTotal = (p) => p.discardPile.reduce((sum, c) => sum + c.value, 0);
    const bestDiscard = Math.max(...handTied.map(discardTotal));
    const winners = handTied.filter((p) => discardTotal(p) === bestDiscard);
    const reason = winners.length > 1 ? "showdown-tie" : handTied.length > 1 ? "showdown-tiebreak" : "showdown";
    const hands = {};
    for (const p of alivePlayers) if (p.hand[0]) hands[p.id] = p.hand[0];
    finishRound(s, winners.map((p) => p.id), { reason, hands }, rng);
    return;
  }
  advanceTurn(s);
}
function finishRound(s, winnerIds, result, rng = Math.random) {
  s.roundWinners = winnerIds;
  s.roundResult = result;
  for (const id of winnerIds) {
    const p = byId(s, id);
    if (p) {
      p.tokens++;
      p.roundWins++;
    }
  }
  const spyPlayers = s.players.filter((p) => p.inRound && p.discardPile.some((c) => c.kind === "spy"));
  let spyFavorId = null;
  if (spyPlayers.length === 1) {
    spyFavorId = spyPlayers[0].id;
    spyPlayers[0].tokens++;
  }
  s.roundResult.spyFavorId = spyFavorId;
  const reached = winnerIds.filter((id) => (byId(s, id)?.tokens ?? 0) >= s.tokensToWin);
  if (spyFavorId && (byId(s, spyFavorId)?.tokens ?? 0) >= s.tokensToWin && !reached.includes(spyFavorId)) {
    reached.push(spyFavorId);
  }
  s.turn = null;
  s.turnEndsAt = null;
  s.pendingAction = null;
  if (reached.length) {
    s.sessionWinner = reached[0];
    s.phase = "results";
  } else {
    s.phase = "roundEnd";
    s.nextFirstPlayerId = winnerIds.length === 1 ? winnerIds[0] : winnerIds[Math.floor(rng() * winnerIds.length)];
  }
}
function playCard(s, player, cardId, rng = Math.random) {
  if (s.phase !== "playing" || s.turn !== player.id || !player.inRound) return false;
  if (s.pendingAction) return false;
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return false;
  if (!legalPlays(s, player).some((c) => c.id === cardId)) return false;
  player.hand = player.hand.filter((c) => c.id !== cardId);
  player.discardPile.push(card);
  for (const viewerId of Object.keys(s.seenHands)) {
    const seen = s.seenHands[viewerId];
    if (seen.targetId === player.id && seen.card.id === card.id) delete s.seenHands[viewerId];
  }
  s.lastPlay = { by: player.id, card: card.kind, outcome: "none" };
  s.recentPlays = [s.lastPlay, ...s.recentPlays].slice(0, 6);
  switch (card.kind) {
    case "princess":
      knockOut(s, player);
      s.lastPlay.outcome = "princess";
      endTurn(s, rng);
      return true;
    case "spy":
      endTurn(s, rng);
      return true;
    case "countess":
    case "handmaid":
      if (card.kind === "handmaid") player.protected = true;
      endTurn(s, rng);
      return true;
    case "chancellor": {
      const drawn = [];
      for (let i = 0; i < 2; i++) {
        const c = s.deck.pop();
        if (c) drawn.push(c);
      }
      if (!drawn.length) {
        s.lastPlay.outcome = "no-target";
        endTurn(s, rng);
        return true;
      }
      player.hand.push(...drawn);
      s.pendingAction = { type: "chancellor", actorId: player.id, cardId: card.id };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return true;
    }
    default: {
      const type = card.kind;
      const targets = validTargets(s, player, type);
      if (!targets.length) {
        s.lastPlay.outcome = "no-target";
        endTurn(s, rng);
        return true;
      }
      s.pendingAction = { type, actorId: player.id, cardId: card.id };
      s.turnEndsAt = Date.now() + s.config.turnSeconds * 1e3;
      return true;
    }
  }
}
function chooseTarget(s, player, targetId, guess, rng = Math.random) {
  const pending = s.pendingAction;
  if (!pending || s.phase !== "playing" || pending.actorId !== player.id) return false;
  if (pending.type === "chancellor") return false;
  const target = byId(s, targetId);
  if (!target) return false;
  if (!validTargets(s, player, pending.type).some((p) => p.id === targetId)) return false;
  if (pending.type === "guard") {
    if (!guess || !GUESSABLE.includes(guess)) return false;
  }
  s.pendingAction = null;
  const play = s.lastPlay;
  if (play) {
    play.targetId = targetId;
    if (guess) play.guess = guess;
  }
  switch (pending.type) {
    case "guard": {
      const hit = target.hand[0]?.kind === guess;
      if (play) play.outcome = hit ? "hit" : "miss";
      if (hit) knockOut(s, target);
      break;
    }
    case "priest": {
      if (target.hand[0]) s.seenHands[player.id] = { targetId, card: target.hand[0] };
      if (play) play.outcome = "peek";
      break;
    }
    case "baron": {
      const mine = player.hand[0]?.value ?? -1;
      const theirs = target.hand[0]?.value ?? -1;
      if (mine > theirs) {
        knockOut(s, target);
        if (play) play.outcome = "win";
      } else if (mine < theirs) {
        knockOut(s, player);
        if (play) play.outcome = "lose";
      } else if (play) play.outcome = "tie";
      break;
    }
    case "king": {
      const myHand = player.hand;
      player.hand = target.hand;
      target.hand = myHand;
      clearPeeksOn(s, player.id);
      clearPeeksOn(s, target.id);
      if (play) play.outcome = "trade";
      break;
    }
    case "prince": {
      const discarded = target.hand[0];
      target.hand = [];
      if (discarded) target.discardPile.push(discarded);
      clearPeeksOn(s, target.id);
      if (discarded?.kind === "princess") {
        knockOut(s, target);
        if (play) play.outcome = "princess";
      } else {
        const drawn = s.deck.pop() ?? s.setAside ?? null;
        if (drawn === s.setAside) s.setAside = null;
        if (drawn) target.hand.push(drawn);
        if (play) play.outcome = "redraw";
      }
      break;
    }
  }
  endTurn(s, rng);
  return true;
}
function resolveChancellor(s, player, keepCardId, rng = Math.random) {
  const pending = s.pendingAction;
  if (!pending || pending.type !== "chancellor" || s.phase !== "playing" || pending.actorId !== player.id) return false;
  const keep = player.hand.find((c) => c.id === keepCardId);
  if (!keep) return false;
  const returned = player.hand.filter((c) => c.id !== keepCardId);
  player.hand = [keep];
  s.deck.unshift(...returned);
  for (const viewerId of Object.keys(s.seenHands)) {
    const seen = s.seenHands[viewerId];
    if (seen.targetId === player.id && seen.card.id !== keepCardId) delete s.seenHands[viewerId];
  }
  s.pendingAction = null;
  if (s.lastPlay) s.lastPlay.outcome = "chancellor";
  endTurn(s, rng);
  return true;
}

// games/love-letter/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
function knownCard(s, bot, targetId) {
  const seen = s.seenHands[bot.id];
  return seen && seen.targetId === targetId ? seen.card : null;
}
function botChooseCard(s, bot, rng = Math.random) {
  const legal = legalPlays(s, bot);
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0];
  const others = (c) => legal.filter((x) => x.id !== c.id);
  const bestOtherValue = (c) => Math.max(...others(c).map((x) => x.value), -1);
  const scored = legal.map((c) => {
    let score;
    switch (c.kind) {
      case "countess":
        score = 100;
        break;
      case "handmaid":
        score = 55;
        break;
      case "spy":
        score = 50;
        break;
      case "guard":
        score = 45;
        break;
      case "priest":
        score = 40;
        break;
      case "prince":
        score = 35;
        break;
      case "chancellor":
        score = 30;
        break;
      case "baron":
        score = bestOtherValue(c) >= 6 ? 45 : bestOtherValue(c) <= 3 ? 10 : 25;
        break;
      case "king":
        score = bestOtherValue(c) <= 3 ? 45 : bestOtherValue(c) >= 7 ? 5 : 20;
        break;
      case "princess":
        score = -100;
        break;
      default:
        score = 0;
    }
    return { card: c, score };
  });
  const best = Math.max(...scored.map((x) => x.score));
  const tied = scored.filter((x) => x.score === best).map((x) => x.card);
  return pick(tied, rng);
}
function botChooseTarget(s, bot, type, rng = Math.random) {
  const targets = validTargets(s, bot, type);
  if (!targets.length) return null;
  const myCard = bot.hand[0];
  const myValue = myCard?.value ?? -1;
  let pool = targets;
  if (type === "prince") {
    const others = targets.filter((p) => p.id !== bot.id);
    if (others.length) pool = others;
  }
  let target = null;
  if (type === "guard") {
    target = pick(pool.filter((p) => {
      const k = knownCard(s, bot, p.id);
      return k && k.kind !== "guard";
    }), rng);
  } else if (type === "prince") {
    target = pick(pool.filter((p) => knownCard(s, bot, p.id)?.kind === "princess"), rng);
  } else if (type === "king") {
    const better = pool.filter((p) => (knownCard(s, bot, p.id)?.value ?? -1) > myValue);
    target = pick(better, rng);
  } else if (type === "baron") {
    const lower = pool.filter((p) => {
      const k = knownCard(s, bot, p.id);
      return k && k.value < myValue;
    });
    target = pick(lower, rng);
    if (!target) {
      const unknown = pool.filter((p) => {
        const k = knownCard(s, bot, p.id);
        return !k || k.value <= myValue;
      });
      target = pick(unknown, rng);
    }
  }
  if (!target) target = pick(pool, rng);
  if (!target) return null;
  if (type === "guard") {
    const known = knownCard(s, bot, target.id);
    const guess = known && known.kind !== "guard" ? known.kind : GUESSABLE[Math.floor(rng() * GUESSABLE.length)];
    return { targetId: target.id, guess };
  }
  if (type === "priest") {
    const unpeeked = pool.filter((p) => s.seenHands[bot.id]?.targetId !== p.id);
    const t = pick(unpeeked, rng) ?? target;
    return { targetId: t.id };
  }
  return { targetId: target.id };
}
function botChooseChancellorKeep(s, bot, rng = Math.random) {
  if (!bot.hand.length) return null;
  const best = Math.max(...bot.hand.map((c) => c.value));
  return pick(bot.hand.filter((c) => c.value === best), rng);
}
function botAct(s, bot, rng = Math.random) {
  if (s.phase !== "playing" || !bot.inRound || !bot.connected) return false;
  const pending = s.pendingAction;
  if (pending && pending.actorId === bot.id) {
    if (pending.type === "chancellor") {
      const keep = botChooseChancellorKeep(s, bot, rng);
      return keep ? resolveChancellor(s, bot, keep.id, rng) : false;
    }
    const d = botChooseTarget(s, bot, pending.type, rng);
    return d ? chooseTarget(s, bot, d.targetId, d.guess, rng) : false;
  }
  if (s.turn !== bot.id || pending) return false;
  const card = botChooseCard(s, bot, rng);
  if (!card) return false;
  if (!playCard(s, bot, card.id, rng)) return false;
  if (s.pendingAction?.actorId === bot.id) return botAct(s, bot, rng);
  return true;
}
export {
  botAct,
  botChooseCard,
  botChooseChancellorKeep,
  botChooseTarget
};
