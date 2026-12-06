// games/coup/logic.ts
var COUP_COST = 7;
var ASSASSIN_COST = 3;
var MUST_COUP_AT = 10;
var CHARS = ["duke", "assassin", "captain", "ambassador", "contessa"];
var CHAR_COUNT = {
  duke: 3,
  assassin: 3,
  captain: 3,
  ambassador: 3,
  contessa: 3
};
var BLOCK_CHARS = {
  "foreign-aid": ["duke"],
  assassinate: ["contessa"],
  steal: ["captain", "ambassador"]
};
var isAlive = (p) => !!p && !p.eliminated;
function legalActions(s, player) {
  if (player.eliminated || s.phase !== "playing") return [];
  if (player.coins >= MUST_COUP_AT) return ["coup"];
  const acts = ["income", "foreign-aid", "tax", "steal", "exchange"];
  if (player.coins >= ASSASSIN_COST) acts.push("assassinate");
  if (player.coins >= COUP_COST) acts.push("coup");
  return acts;
}
function isChallengeable(a) {
  return !!a.char;
}
function isBlockable(a) {
  return !!BLOCK_CHARS[a.kind];
}
function canBlock(s, player, a) {
  if (!isBlockable(a) || !isAlive(player) || player.id === a.actorId) return false;
  if (a.kind === "foreign-aid") return true;
  return player.id === a.targetId;
}

// games/coup/bots.ts
var zeroChars = () => ({ duke: 0, assassin: 0, captain: 0, ambassador: 0, contessa: 0 });
function createBotMemory() {
  return { round: -1, seq: 0, claimsTotal: 0, challenges: 0, players: {}, lastFeed: [] };
}
function rec(mem, id) {
  let r = mem.players[id];
  if (!r) {
    r = {
      claims: zeroChars(),
      proven: zeroChars(),
      caught: 0,
      caughtChar: zeroChars(),
      provenThenSwapped: {},
      lastClaimSeq: {},
      lastExchangeSeq: -1
    };
    mem.players[id] = r;
  }
  return r;
}
function applyFeed(mem, e) {
  switch (e.kind) {
    case "action": {
      mem.seq += 1;
      if (e.by && e.char) {
        const r = rec(mem, e.by);
        r.claims[e.char] += 1;
        r.lastClaimSeq[e.char] = mem.seq;
        mem.claimsTotal += 1;
      }
      break;
    }
    case "block": {
      if (e.by && e.char) {
        const r = rec(mem, e.by);
        r.claims[e.char] += 1;
        r.lastClaimSeq[e.char] = mem.seq;
        mem.claimsTotal += 1;
      }
      break;
    }
    case "challenge-win":
    case "block-challenge-win": {
      mem.challenges += 1;
      if (e.targetId && e.char) {
        const r = rec(mem, e.targetId);
        r.proven[e.char] += 1;
        r.provenThenSwapped[e.char] = mem.seq;
      }
      break;
    }
    case "challenge-fail":
    case "block-challenge-fail": {
      mem.challenges += 1;
      if (e.targetId && e.char) {
        const r = rec(mem, e.targetId);
        r.caught += 1;
        r.caughtChar[e.char] += 1;
      }
      break;
    }
    case "exchange": {
      if (e.by) {
        const r = rec(mem, e.by);
        r.claims = zeroChars();
        r.proven = zeroChars();
        r.provenThenSwapped = {};
        r.lastExchangeSeq = mem.seq;
      }
      break;
    }
    default:
      break;
  }
}
function updateBotMemory(mem, s) {
  if (mem.round !== s.round) {
    mem.round = s.round;
    mem.seq = 0;
    mem.claimsTotal = 0;
    mem.challenges = 0;
    mem.players = {};
    mem.lastFeed = [];
  }
  const seen = new Set(mem.lastFeed);
  const fresh = s.feed.filter((e) => !seen.has(e));
  for (let i = fresh.length - 1; i >= 0; i--) applyFeed(mem, fresh[i]);
  mem.lastFeed = [...s.feed];
}
var holds = (bot, char) => bot.hand.some((c) => c.kind === char);
var influence = (p) => p.hand.length;
var aliveOpponents = (s, bot) => s.players.filter((p) => !p.eliminated && p.id !== bot.id);
var revealedCount = (s, char) => s.players.reduce((n, p) => n + p.revealed.filter((c) => c.kind === char).length, 0);
var revealedTotal = (s) => s.players.reduce((n, p) => n + p.revealed.length, 0);
function copiesLeft(s, bot, char) {
  return CHAR_COUNT[char] - revealedCount(s, char) - bot.hand.filter((c) => c.kind === char).length;
}
function suspicionScore(mem, s, bot, claimantId, char, excludeCurrent = false) {
  const left = copiesLeft(s, bot, char);
  if (left <= 0) return Infinity;
  const r = mem.players[claimantId];
  const claims = r?.claims[char] ?? 0;
  const priorClaims = excludeCurrent ? Math.max(0, claims - 1) : claims;
  let score = 0.9;
  score += priorClaims * 0.55;
  score += (r?.caughtChar[char] ?? 0) * 1.1 + Math.max(0, (r?.caught ?? 0) - (r?.caughtChar[char] ?? 0)) * 0.4;
  const swappedSeq = r?.provenThenSwapped[char];
  if (swappedSeq != null) {
    const age = mem.seq - swappedSeq;
    score += age <= 2 ? 2.2 : age <= 5 ? 1.3 : 0.6;
  }
  const claimants = /* @__PURE__ */ new Set();
  for (const p of s.players) {
    if (p.eliminated) continue;
    if ((mem.players[p.id]?.claims[char] ?? 0) > 0) claimants.add(p.id);
  }
  if (excludeCurrent) claimants.add(claimantId);
  score += Math.max(0, claimants.size - left) * 0.9;
  score += (2 - left) * 0.5;
  return score;
}
function credibleClaim(mem, s, bot, playerId, char) {
  if ((mem.players[playerId]?.claims[char] ?? 0) <= 0) return false;
  return suspicionScore(mem, s, bot, playerId, char) < 1.6;
}
function ownClaimRisk(mem, bot, char) {
  const r = mem.players[bot.id];
  if (!r) return 0;
  let risk = r.claims[char] * 0.45 + r.caught * 0.6 + r.caughtChar[char] * 0.5;
  if (r.provenThenSwapped[char] != null) risk += 1.6;
  return Math.min(3, risk);
}
var tableChallengeRate = (mem) => mem.claimsTotal > 0 ? Math.min(0.8, mem.challenges / mem.claimsTotal) : 0.25;
function threatScore(p) {
  return p.coins + 3 * influence(p) + (p.coins >= 7 ? 4 : 0);
}
var noisyThreshold = (base, rng) => base * (0.85 + rng() * 0.3);
var BASE_VALUE = {
  duke: 5,
  assassin: 4.4,
  captain: 3.4,
  contessa: 3,
  ambassador: 2.4
};
function cardValue(s, bot, mem, kind) {
  let v = BASE_VALUE[kind];
  const opps = aliveOpponents(s, bot);
  const aliveCount = opps.length + 1;
  const oppMaxCoins = Math.max(0, ...opps.map((p) => p.coins));
  const early = revealedTotal(s) <= 4;
  switch (kind) {
    case "duke":
      if (early) v += 0.6;
      if (aliveCount <= 2 && bot.coins >= 7) v -= 0.8;
      break;
    case "assassin":
      v += bot.coins >= 3 ? 1.3 : bot.coins >= 2 ? 0.4 : -0.3;
      if (aliveCount <= 3) v += 0.7;
      if (oppMaxCoins >= 7) v += 0.5;
      break;
    case "captain":
      if (opps.some((p) => p.coins >= 4)) v += 0.5;
      break;
    case "contessa": {
      const recentAssassin = opps.some((p) => {
        const seq = mem.players[p.id]?.lastClaimSeq.assassin;
        return seq != null && mem.seq - seq <= 2;
      });
      const anyAssassin = opps.some((p) => (mem.players[p.id]?.claims.assassin ?? 0) > 0);
      if (recentAssassin) v += 2.8;
      else if (anyAssassin) v += 0.8;
      if (aliveCount <= 2) {
        if (oppMaxCoins >= 7) v -= 0.6;
        else if (oppMaxCoins >= 3) v += 1.2;
        else v += 0.3;
      }
      break;
    }
    case "ambassador":
      v += revealedTotal(s) <= 3 ? 0.5 : -0.2;
      break;
  }
  return v;
}
function botDeclare(s, bot, mem, rng = Math.random) {
  const legal = legalActions(s, bot);
  const opps = aliveOpponents(s, bot);
  const inf = influence(bot);
  const challengeRate = tableChallengeRate(mem);
  const candidates = [];
  const push = (kind, score, targetId) => {
    if (legal.includes(kind)) candidates.push({ kind, targetId, score: score + rng() * 0.55 });
  };
  push("income", 2.4 + (bot.coins === 6 ? 0.7 : 0) + (bot.coins >= 7 ? -1.2 : 0) + (inf === 1 ? 0.4 : 0));
  if (legal.includes("foreign-aid")) {
    const dukeRisk = opps.some((p) => credibleClaim(mem, s, bot, p.id, "duke")) ? 2.4 : copiesLeft(s, bot, "duke") >= 2 ? 0.8 : 0.3;
    push("foreign-aid", 4.3 - dukeRisk - (bot.coins >= 7 ? 1 : 0));
  }
  if (legal.includes("coup") && opps.length) {
    let best = null;
    let bestValue = -Infinity;
    for (const p of opps) {
      const value = threatScore(p) + (influence(p) === 1 ? 2.5 : 0) + (p.coins >= 7 ? 1.5 : 0) + rng() * 1;
      if (value > bestValue) {
        bestValue = value;
        best = p;
      }
    }
    push("coup", 9 + bestValue * 0.5 + (bot.coins >= 10 ? 50 : 0) + (bot.coins >= 9 ? 1.2 : 0), best.id);
  }
  if (legal.includes("tax")) {
    if (holds(bot, "duke")) {
      push("tax", 6.4 - (bot.coins >= 7 ? 1 : 0));
    } else if (copiesLeft(s, bot, "duke") >= 2) {
      push("tax", 4.9 - ownClaimRisk(mem, bot, "duke") * 0.7 - challengeRate * 1.6 - (inf === 1 ? 1.2 : 0));
    } else if (copiesLeft(s, bot, "duke") === 1) {
      push("tax", 2.2 - ownClaimRisk(mem, bot, "duke"));
    }
  }
  if (legal.includes("assassinate") && opps.length) {
    const trueClaim = holds(bot, "assassin");
    if (trueClaim || copiesLeft(s, bot, "assassin") >= 2) {
      let best = null;
      let bestValue = -Infinity;
      for (const p of opps) {
        const blockRisk = credibleClaim(mem, s, bot, p.id, "contessa") ? 2.6 : 0.7 + (copiesLeft(s, bot, "contessa") >= 2 ? 0.4 : 0) + (influence(p) === 1 ? 0.3 : 0);
        const value = (influence(p) === 1 ? 3.4 : 0) + threatScore(p) * 0.5 - blockRisk + rng() * 1;
        if (value > bestValue) {
          bestValue = value;
          best = p;
        }
      }
      const challengeRisk = trueClaim ? 0.35 : 1.15 + ownClaimRisk(mem, bot, "assassin") * 0.6;
      let score = 6 + bestValue - challengeRisk;
      if (best && influence(best) === 1 && trueClaim && bot.coins < 9) score += 1.8;
      if (opps.length === 1 && opps[0].coins >= 7 && bot.coins < 7) score += 1.8;
      push("assassinate", score, best.id);
    }
  }
  if (legal.includes("steal")) {
    const targets = opps.filter((p) => p.coins >= 1);
    if (targets.length) {
      const trueClaim = holds(bot, "captain");
      const left = copiesLeft(s, bot, "captain");
      if (trueClaim || left >= 1) {
        let best = null;
        let bestValue = -Infinity;
        for (const p of targets) {
          const blockRisk = credibleClaim(mem, s, bot, p.id, "captain") || credibleClaim(mem, s, bot, p.id, "ambassador") ? 2.1 : 0.65;
          const value = Math.min(2, p.coins) * 0.95 + threatScore(p) * 0.28 - blockRisk + rng() * 1;
          if (value > bestValue) {
            bestValue = value;
            best = p;
          }
        }
        const challengeRisk = trueClaim ? 0.35 : left >= 2 ? 1.05 + ownClaimRisk(mem, bot, "captain") * 0.6 : 2.2;
        let score = 1.6 + bestValue - challengeRisk;
        if (opps.length === 1 && opps[0].coins >= 7 && bot.coins < 7) score += 1.6;
        push("steal", score, best.id);
      }
    }
  }
  if (legal.includes("exchange")) {
    const trueClaim = holds(bot, "ambassador");
    const left = copiesLeft(s, bot, "ambassador");
    if (trueClaim || left >= 1) {
      const values = bot.hand.map((c) => cardValue(s, bot, mem, c.kind));
      const minValue = Math.min(...values);
      const duplicate = bot.hand.length === 2 && bot.hand[0].kind === bot.hand[1].kind;
      const weakness = 5.2 - minValue + (duplicate ? 1.3 : 0) + (values.reduce((a, b) => a + b, 0) < 6 ? 0.8 : 0);
      const challengeRisk = trueClaim ? 0.35 : left >= 2 ? 1 + ownClaimRisk(mem, bot, "ambassador") * 0.5 : 1.9;
      let score = 1.7 + weakness * 0.65 + (revealedTotal(s) <= 3 ? 0.7 : 0) - challengeRisk;
      if (trueClaim && weakness > 2) score += 1;
      push("exchange", score);
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0] ?? { kind: "income" };
  return { kind: top.kind, targetId: top.targetId };
}
function botRespond(s, bot, mem, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "respond") return "pass";
  const action = pending.action;
  if (!isChallengeable(action) || !action.char) return "pass";
  if (copiesLeft(s, bot, action.char) <= 0) return "challenge";
  const susp = suspicionScore(mem, s, bot, action.actorId, action.char, true);
  const inf = influence(bot);
  const targeted = action.targetId === bot.id;
  let threshold = inf >= 2 ? 2.3 : 3.6;
  if (action.kind === "assassinate" && targeted) {
    if (holds(bot, "contessa")) {
      if (inf === 1) return "pass";
      threshold = 4.2;
    } else if (inf === 1) {
      threshold = 3.4;
    } else {
      threshold = 3;
    }
  } else if (action.kind === "steal" && targeted) {
    threshold -= 0.4;
    if (holds(bot, "captain") || holds(bot, "ambassador")) threshold += 1.2;
  } else if (action.kind === "exchange") {
    threshold += 0.4;
  } else if (action.kind === "assassinate" && !targeted) {
    threshold += 0.6;
  } else if (action.kind === "steal" && !targeted) {
    threshold += 0.3;
  }
  if (aliveOpponents(s, bot).length === 1) threshold -= 0.4;
  return susp >= noisyThreshold(threshold, rng) ? "challenge" : "pass";
}
function botBlock(s, bot, mem, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "respond" && pending.stage !== "blockWindow") return null;
  const action = pending.action;
  if (!canBlock(s, bot, action)) return null;
  const blockChars = BLOCK_CHARS[action.kind] ?? [];
  const inf = influence(bot);
  if (action.kind === "foreign-aid") {
    if (holds(bot, "duke")) return rng() < 0.92 ? "duke" : null;
    const actor = s.players.find((p) => p.id === action.actorId);
    if (inf >= 2 && actor && actor.coins >= 5 && copiesLeft(s, bot, "duke") >= 2 && rng() < 0.22) return "duke";
    return null;
  }
  if (action.kind === "assassinate") {
    if (holds(bot, "contessa")) return "contessa";
    if (copiesLeft(s, bot, "contessa") <= 0) return null;
    if (inf === 1) return rng() < 0.85 ? "contessa" : null;
    return copiesLeft(s, bot, "contessa") >= 2 && rng() < 0.12 ? "contessa" : null;
  }
  if (action.kind === "steal") {
    if (holds(bot, "captain")) return "captain";
    if (holds(bot, "ambassador")) return "ambassador";
    if (copiesLeft(s, bot, "captain") >= 2) {
      const p = inf === 1 ? 0.08 : bot.coins >= 6 ? 0.35 : 0.18;
      if (rng() < p) return "captain";
    }
    if (copiesLeft(s, bot, "captain") < 2 && copiesLeft(s, bot, "ambassador") >= 2 && inf >= 2 && rng() < 0.15) {
      return "ambassador";
    }
    return null;
  }
  return blockChars.find((c) => holds(bot, c)) ?? null;
}
function botChallengeBlock(s, bot, mem, rng = Math.random) {
  const pending = s.pending;
  if (!pending || pending.stage !== "blockRespond") return "pass";
  if (copiesLeft(s, bot, pending.blockChar) <= 0) return "challenge";
  const susp = suspicionScore(mem, s, bot, pending.blockerId, pending.blockChar, true);
  const inf = influence(bot);
  let threshold = inf >= 2 ? 2.4 : 3.7;
  if (pending.action.actorId === bot.id) {
    threshold -= 0.6;
    if (pending.action.kind === "assassinate" && inf === 1) threshold = 3.4;
  }
  if (aliveOpponents(s, bot).length === 1) threshold -= 0.3;
  return susp >= noisyThreshold(threshold, rng) ? "challenge" : "pass";
}
function botChooseLose(s, bot, mem) {
  let worst = bot.hand[0];
  let worstValue = Infinity;
  for (const card of bot.hand) {
    const v = cardValue(s, bot, mem, card.kind);
    if (v < worstValue) {
      worstValue = v;
      worst = card;
    }
  }
  return worst.id;
}
var SYNERGY = {
  "assassin+duke": 1.6,
  "contessa+duke": 1.1,
  "assassin+contessa": 1.3,
  "captain+duke": 0.8,
  "captain+contessa": 0.5,
  "assassin+captain": 0.6
};
function comboScore(s, bot, mem, kinds) {
  let score = kinds.reduce((n, k) => n + cardValue(s, bot, mem, k), 0);
  if (kinds.length === 2) {
    if (kinds[0] === kinds[1]) {
      score -= kinds[0] === "duke" && revealedTotal(s) <= 3 ? 0.7 : 1.6;
    } else {
      const key = [...kinds].sort().join("+");
      score += SYNERGY[key] ?? 0;
    }
  }
  return score;
}
function botChooseExchange(s, bot, mem, rng = Math.random) {
  const pending = s.pending;
  const keepCount = pending?.stage === "exchange" ? pending.keepCount : Math.min(2, bot.hand.length);
  const hand = bot.hand;
  let best = hand.slice(0, keepCount).map((c) => c.id);
  let bestScore = -Infinity;
  const idx = hand.map((_, i) => i);
  const combos = [];
  const walk = (start, chosen) => {
    if (chosen.length === keepCount) {
      combos.push([...chosen]);
      return;
    }
    for (let i = start; i < idx.length; i++) {
      chosen.push(idx[i]);
      walk(i + 1, chosen);
      chosen.pop();
    }
  };
  walk(0, []);
  for (const combo of combos) {
    const kinds = combo.map((i) => hand[i].kind);
    const score = comboScore(s, bot, mem, kinds) + rng() * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = combo.map((i) => hand[i].id);
    }
  }
  return best;
}
export {
  CHARS,
  botBlock,
  botChallengeBlock,
  botChooseExchange,
  botChooseLose,
  botDeclare,
  botRespond,
  cardValue,
  copiesLeft,
  createBotMemory,
  suspicionScore,
  threatScore,
  updateBotMemory
};
