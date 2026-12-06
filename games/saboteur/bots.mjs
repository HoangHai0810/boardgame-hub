// games/saboteur/logic.ts
var keyOf = (x, y) => `${x},${y}`;
var opp = (s) => s === "top" ? "bottom" : s === "bottom" ? "top" : s === "left" ? "right" : "left";
var rot180 = (edges) => edges.map(opp);
var step = (x, y, s) => s === "top" ? [x, y + 1] : s === "right" ? [x + 1, y] : s === "bottom" ? [x, y - 1] : [x - 1, y];
var SIDES = ["top", "right", "bottom", "left"];
function effEdges(c) {
  if (c.kind === "start") return [...SIDES];
  if (c.kind === "goal") {
    if (c.faceDown) return [];
    const e2 = c.goalEdges ?? [];
    return c.rotated ? rot180(e2) : [...e2];
  }
  const e = c.card?.edges ?? [];
  return c.rotated ? rot180(e) : [...e];
}
var effCardEdges = (card, rotated) => rotated ? rot180(card.edges) : [...card.edges];
var nuggets = (p) => p.gold.reduce((a, c) => a + c.value, 0);
var byId = (s, id) => s.players.find((p) => p.id === id);
var START_POS = [0, 0];
function cellEdges(c) {
  if (c.kind === "start") return [...SIDES];
  if (c.kind === "goal") return c.faceDown ? [] : [...c.edges ?? []];
  return [...c.edges ?? []];
}
function availableCellsOnBoard(cells) {
  const byKey = new Map(cells.map((c) => [keyOf(c.x, c.y), c]));
  const visited = /* @__PURE__ */ new Set();
  const avail = [];
  const walk = (x, y) => {
    const k = keyOf(x, y);
    if (visited.has(k)) return;
    visited.add(k);
    const cell = byKey.get(k);
    if (!cell) {
      avail.push({ x, y });
      return;
    }
    if (cell.kind === "goal" && cell.faceDown) return;
    if (cell.kind === "tunnel" && cell.path === "deadend") return;
    for (const e of cellEdges(cell)) {
      const [nx, ny] = step(x, y, e);
      const nk = keyOf(nx, ny);
      const ncell = byKey.get(nk);
      if (!ncell) {
        if (!visited.has(nk)) {
          visited.add(nk);
          avail.push({ x: nx, y: ny });
        }
      } else if (cellEdges(ncell).includes(opp(e))) {
        walk(nx, ny);
      }
    }
  };
  walk(START_POS[0], START_POS[1]);
  return avail;
}
function goldPickCurrent(s) {
  if (!s.goldPick) return void 0;
  return byId(s, s.goldPick.order[s.goldPick.idx]);
}
function publicBoard(s) {
  return Object.values(s.board).map((c) => {
    if (c.kind === "goal") {
      return c.faceDown ? { x: c.x, y: c.y, kind: "goal", faceDown: true } : { x: c.x, y: c.y, kind: "goal", faceDown: false, isGold: c.isGold, edges: effEdges(c) };
    }
    if (c.kind === "start") return { x: c.x, y: c.y, kind: "start" };
    return { x: c.x, y: c.y, kind: "tunnel", path: c.card.path, edges: effEdges(c) };
  });
}
function publicState(s) {
  const revealRoles = s.phase === "roundEnd" || s.phase === "results";
  return {
    roomCode: s.roomCode,
    phase: s.phase,
    round: s.round,
    config: s.config,
    turn: s.turn,
    turnEndsAt: s.turnEndsAt,
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    goldDeckCount: s.goldDeck.length,
    board: publicBoard(s),
    roundWinner: s.roundWinner,
    goldPick: s.goldPick ? { pickerId: s.goldPick.order[s.goldPick.idx] ?? null, remaining: s.goldPick.cards.length, order: [...s.goldPick.order], pickedCount: Object.keys(s.goldPick.picked).length } : null,
    pickEndsAt: s.pickEndsAt,
    lastRound: s.lastRound,
    winners: s.winners,
    feed: s.feed.slice(-20),
    chat: s.chat,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar ?? null,
      isHost: p.isHost,
      connected: p.connected,
      isBot: !!p.isBot,
      role: revealRoles ? p.role : null,
      handCount: p.hand.length,
      broken: [...p.broken],
      goldCount: p.gold.length,
      // Nugget totals stay secret until the final results — at round end
      // only the role is revealed (gold cards are counted, not valued).
      nuggets: s.phase === "results" ? nuggets(p) : null,
      wins: p.wins
    }))
  };
}
function privateState(s, me) {
  return {
    myHand: me.hand,
    myRole: me.role,
    myGold: me.gold,
    myNuggets: nuggets(me),
    mySeenGoals: { ...s.seenGoals[me.id] ?? {} },
    // Face-down pick (design screen 9 + official rules): the current
    // picker sees only the remaining cards' ids — never their values.
    // Values stay secret until the final results; picking is by id.
    goldPickCards: s.phase === "goldPick" && goldPickCurrent(s)?.id === me.id ? (s.goldPick?.cards ?? []).map((c) => ({ id: c.id })) : null
  };
}

// games/saboteur/bots.ts
var SIDES2 = ["top", "right", "bottom", "left"];
var step2 = (x, y, s) => s === "top" ? [x, y + 1] : s === "right" ? [x + 1, y] : s === "bottom" ? [x, y - 1] : [x - 1, y];
var toMap = (cells) => new Map(cells.map((c) => [keyOf(c.x, c.y), c]));
function cellEdges2(c) {
  if (c.kind === "start") return [...SIDES2];
  if (c.kind === "goal") return c.faceDown ? [] : [...c.edges ?? []];
  return [...c.edges ?? []];
}
var DIST_CAP = 20;
var cap = (d) => Math.min(d, DIST_CAP);
function distToGoal(cells, goalKey) {
  return distToGoalMap(toMap(cells), goalKey);
}
function distToGoalMap(map, goalKey) {
  let minX = -3, maxX = 11, minY = -8, maxY = 8;
  for (const c of map.values()) {
    minX = Math.min(minX, c.x - 1);
    maxX = Math.max(maxX, c.x + 1);
    minY = Math.min(minY, c.y - 1);
    maxY = Math.max(maxY, c.y + 1);
  }
  minX = Math.max(minX, -6);
  maxX = Math.min(maxX, 14);
  minY = Math.max(minY, -10);
  maxY = Math.min(maxY, 10);
  const inBounds = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
  const exitsCache = /* @__PURE__ */ new Map();
  const exitsOf = (x, y) => {
    const k = keyOf(x, y);
    let exits = exitsCache.get(k);
    if (exits) return exits;
    const cell = map.get(k);
    if (!cell) {
      exits = SIDES2.filter((s) => {
        const [nx, ny] = step2(x, y, s);
        const n = map.get(keyOf(nx, ny));
        if (!n) return true;
        if (n.kind === "goal" && n.faceDown) return true;
        return cellEdges2(n).includes(opp(s));
      });
    } else if (cell.kind === "tunnel" && cell.path === "deadend") {
      exits = [];
    } else if (cell.kind === "goal" && cell.faceDown) {
      exits = [];
    } else {
      exits = cellEdges2(cell);
    }
    exitsCache.set(k, exits);
    return exits;
  };
  const dist = /* @__PURE__ */ new Map();
  const buckets = /* @__PURE__ */ new Map();
  const push = (cost, x, y) => {
    const k = keyOf(x, y);
    if ((dist.get(k) ?? Infinity) <= cost) return;
    dist.set(k, cost);
    const b = buckets.get(cost) ?? [];
    b.push([x, y]);
    buckets.set(cost, b);
  };
  push(0, 0, 0);
  for (let cost = 0; cost <= DIST_CAP + 5; cost++) {
    const bucket = buckets.get(cost);
    if (!bucket) continue;
    for (const [x, y] of bucket) {
      if (dist.get(keyOf(x, y)) !== cost) continue;
      for (const s of exitsOf(x, y)) {
        const [nx, ny] = step2(x, y, s);
        const nk = keyOf(nx, ny);
        if (nk === goalKey) return cost;
        if (!inBounds(nx, ny)) continue;
        const n = map.get(nk);
        if (!n) {
          push(cost + 1, nx, ny);
        } else if (n.kind === "goal" && n.faceDown) {
          continue;
        } else if (n.kind === "tunnel" && n.path === "deadend") {
          continue;
        } else if (cellEdges2(n).includes(opp(s))) {
          push(cost, nx, ny);
        }
      }
    }
  }
  return Infinity;
}
function networkCells(map) {
  const visited = /* @__PURE__ */ new Set([keyOf(0, 0)]);
  const queue = [[0, 0]];
  while (queue.length) {
    const [x, y] = queue.pop();
    const cell = map.get(keyOf(x, y));
    if (!cell) continue;
    if (cell.kind === "tunnel" && cell.path === "deadend") continue;
    if (cell.kind === "goal" && cell.faceDown) continue;
    for (const s of cellEdges2(cell)) {
      const [nx, ny] = step2(x, y, s);
      const nk = keyOf(nx, ny);
      if (visited.has(nk)) continue;
      const n = map.get(nk);
      if (!n) continue;
      if (n.kind === "goal" && n.faceDown) continue;
      if (n.kind === "tunnel" && n.path === "deadend") continue;
      if (!cellEdges2(n).includes(opp(s))) continue;
      visited.add(nk);
      queue.push([nx, ny]);
    }
  }
  return visited;
}
function neutralDist(map, goalKeys) {
  let best = Infinity;
  for (const gk of goalKeys) {
    const cell = map.get(gk);
    if (cell?.kind === "goal" && cell.faceDown) best = Math.min(best, distToGoalMap(map, gk));
  }
  return best;
}
function goalProbabilities(s, bot) {
  const pub = publicState(s);
  const priv = privateState(s, bot);
  const probs = {};
  let known = 0;
  const unknown = [];
  for (const c of pub.board) {
    if (c.kind !== "goal") continue;
    const k = keyOf(c.x, c.y);
    if (!c.faceDown) {
      probs[k] = c.isGold ? 1 : 0;
      if (c.isGold) known = 1;
      continue;
    }
    const seen = priv.mySeenGoals[k];
    if (seen === "gold") {
      probs[k] = 1;
      known = 1;
    } else if (seen === "rock") probs[k] = 0;
    else unknown.push(k);
  }
  const rest = unknown.length ? (1 - known) / unknown.length : 0;
  for (const k of unknown) probs[k] = rest;
  return probs;
}
function createBotMemory() {
  return { round: -1, players: {}, lastFeed: [] };
}
function rec(mem, id) {
  let r = mem.players[id];
  if (!r) {
    r = { placements: [], breaks: [], repairs: [], rockfalls: [], maps: [], discards: 0, rocksOpened: 0 };
    mem.players[id] = r;
  }
  return r;
}
function applyFeed(mem, e) {
  if (!e.actorId) return;
  const r = rec(mem, e.actorId);
  switch (e.kind) {
    case "place-path":
      if (e.targetId) r.placements.push(e.targetId);
      break;
    case "break":
      if (e.targetId) r.breaks.push(e.targetId);
      break;
    case "repair":
      if (e.targetId) r.repairs.push(e.targetId);
      break;
    case "rockfall":
      if (e.targetId) r.rockfalls.push(e.targetId);
      break;
    case "map":
      if (e.targetId) r.maps.push(e.targetId);
      break;
    case "discard":
      r.discards += 1;
      break;
    case "goal-rock":
      r.rocksOpened += 1;
      break;
    default:
      break;
  }
}
function updateBotMemory(mem, s) {
  if (mem.round !== s.round) {
    mem.round = s.round;
    mem.players = {};
    mem.lastFeed = [];
  }
  const seen = new Set(mem.lastFeed);
  let startIdx = 0;
  for (let i = s.feed.length - 1; i >= 0; i--) {
    if (s.feed[i].kind === "round-start") {
      startIdx = i + 1;
      break;
    }
  }
  for (let i = startIdx; i < s.feed.length; i++) {
    if (!seen.has(s.feed[i])) applyFeed(mem, s.feed[i]);
  }
  mem.lastFeed = [...s.feed];
}
function buildSuspicionCtx(mem, s) {
  const pub = publicState(s);
  const map = toMap(pub.board);
  const goalKeys = pub.board.filter((c) => c.kind === "goal").map((c) => keyOf(c.x, c.y));
  const base = cap(neutralDist(map, goalKeys));
  const helpByCell = /* @__PURE__ */ new Map();
  const network = networkCells(map);
  const placedCells = /* @__PURE__ */ new Set();
  for (const r of Object.values(mem.players)) for (const k of r.placements) placedCells.add(k);
  for (const k of placedCells) {
    const cell = map.get(k);
    if (!cell) continue;
    if (!network.has(k) && cell.path !== "deadend") continue;
    const without = new Map(map);
    without.delete(k);
    helpByCell.set(k, cap(neutralDist(without, goalKeys)) - base);
  }
  const frontier = new Set(availableCellsOnBoard(pub.board).map((c) => keyOf(c.x, c.y)));
  const helpTotal = /* @__PURE__ */ new Map();
  for (const [id, r] of Object.entries(mem.players)) {
    let total = 0;
    for (const k of r.placements) total += helpByCell.get(k) ?? 0;
    helpTotal.set(id, total);
  }
  return { map, goalKeys, helpByCell, frontier, helpTotal };
}
var LEADER_HELP = 1.5;
function evidenceOf(mem, ctx, playerId) {
  const r = mem.players[playerId];
  if (!r) return 0;
  let n = 0;
  for (const k of r.placements) if ((ctx.helpByCell.get(k) ?? 0) <= -0.5) n += 1;
  for (const v of r.breaks) if ((ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP) n += 1;
  for (const k of r.rockfalls) if (ctx.frontier.has(k)) n += 1;
  return n;
}
function suspicionInCtx(mem, ctx, playerId) {
  const r = mem.players[playerId];
  if (!r) return 0;
  let score = 0;
  let negHelp = 0;
  for (const k of r.placements) {
    const h = ctx.helpByCell.get(k) ?? 0;
    if (h < 0) negHelp += h;
    const cell = ctx.map.get(k);
    if (cell?.kind === "tunnel" && cell.path === "deadend") {
      const nearGoal = SIDES2.some((sd) => {
        const [nx, ny] = step2(cell.x, cell.y, sd);
        const n = ctx.map.get(keyOf(nx, ny));
        return n?.kind === "goal" && n.faceDown;
      });
      if (nearGoal) score += 0.8;
    }
  }
  score += -negHelp * 1.1;
  for (const v of r.breaks) score += (ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP ? 1.5 : 0.6;
  for (const k of r.rockfalls) score += ctx.frontier.has(k) ? 1.3 : 0.5;
  for (const v of r.repairs) score -= (ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP ? 1 : 0.4;
  score += r.maps.length * 0.1 + r.discards * 0.04;
  score -= Math.max(0, ctx.helpTotal.get(playerId) ?? 0) * 0.35;
  score -= r.rocksOpened * 0.4;
  return score;
}
function suspicionScore(mem, s, playerId) {
  return suspicionInCtx(mem, buildSuspicionCtx(mem, s), playerId);
}
var jitter = (rng) => (rng() - 0.5) * 0.3;
function botTurn(s, bot, mem, rng = Math.random) {
  const pub = publicState(s);
  const priv = privateState(s, bot);
  const hand = priv.myHand;
  if (!hand.length) return { type: "discard", cardId: "" };
  const isSaboteur = priv.myRole === "saboteur";
  const cells = pub.board;
  const map = toMap(cells);
  const probs = goalProbabilities(s, bot);
  const goalKeys = Object.keys(probs);
  const distBefore = {};
  for (const gk of goalKeys) distBefore[gk] = distToGoalMap(map, gk);
  const frontierCells = availableCellsOnBoard(cells);
  const frontierSet = new Set(frontierCells.map((c) => keyOf(c.x, c.y)));
  const progress = Math.min(...goalKeys.filter((gk) => probs[gk] > 0).map((gk) => cap(distBefore[gk])), DIST_CAP);
  const deckEmpty = pub.deckCount === 0;
  const w = progress <= 3 || deckEmpty ? 1 : progress <= 5 ? 0.6 : progress <= 7 ? 0.3 : 0.15;
  const legalCellsFor = (card, rotated) => {
    const edges = effCardEdges(card, rotated);
    return frontierCells.filter(({ x, y }) => {
      for (const sd of SIDES2) {
        const [nx, ny] = step2(x, y, sd);
        const n = map.get(keyOf(nx, ny));
        if (!n) continue;
        if (n.kind === "goal" && n.faceDown) continue;
        if (edges.includes(sd) !== cellEdges2(n).includes(opp(sd))) return false;
      }
      return true;
    });
  };
  const weightedGain = (distAfter) => {
    let g = 0;
    for (const gk of goalKeys) if (probs[gk] > 0) g += probs[gk] * (cap(distBefore[gk]) - cap(distAfter[gk]));
    return g;
  };
  const distsFor = (variant) => {
    const vm = toMap(variant);
    const out = {};
    for (const gk of goalKeys) out[gk] = probs[gk] > 0 ? distToGoalMap(vm, gk) : distBefore[gk];
    return out;
  };
  const candidates = [];
  const pathCards = hand.filter((c) => c.kind === "path");
  const actionCards = hand.filter((c) => c.kind !== "path");
  const canPlace = bot.broken.length === 0;
  let bestPlacementByCard = /* @__PURE__ */ new Map();
  if (canPlace) {
    const seenCand = /* @__PURE__ */ new Set();
    const outcomeCache = /* @__PURE__ */ new Map();
    for (const card of pathCards) {
      for (const rotated of [false, true]) {
        const edges = effCardEdges(card, rotated);
        const edgesKey = [...edges].sort().join("");
        for (const cell of legalCellsFor(card, rotated)) {
          const candKey = `${card.id}|${cell.x},${cell.y}|${edgesKey}`;
          if (seenCand.has(candKey)) continue;
          seenCand.add(candKey);
          const variant = [...cells, { x: cell.x, y: cell.y, kind: "tunnel", path: card.path, edges }];
          const revealKeys = [];
          if (card.path === "passage") {
            for (const sd of edges) {
              const [gx, gy] = step2(cell.x, cell.y, sd);
              const g = map.get(keyOf(gx, gy));
              if (g?.kind === "goal" && g.faceDown) revealKeys.push(keyOf(gx, gy));
            }
          }
          const revealKey = revealKeys[0] ?? null;
          const revealsKnownGold = revealKeys.some((k) => probs[k] === 1);
          let score;
          if (revealsKnownGold && !isSaboteur) {
            score = 100;
          } else if (revealsKnownGold && isSaboteur) {
            score = -100;
          } else {
            let variantForDist = variant;
            if (revealKeys.length) {
              variantForDist = variant.map((c) => {
                const k = keyOf(c.x, c.y);
                if (!revealKeys.includes(k)) return c;
                const facing = SIDES2.find((sd) => {
                  const [nx, ny] = step2(cell.x, cell.y, sd);
                  return nx === c.x && ny === c.y;
                });
                return { ...c, faceDown: false, isGold: false, edges: [opp(facing)] };
              });
            }
            const outcomeKey = `${cell.x},${cell.y}|${edgesKey}|${card.path}|${revealKeys.join(";")}`;
            let outcome = outcomeCache.get(outcomeKey);
            if (!outcome) {
              let frontierDelta2 = -1;
              if (card.path === "passage") {
                for (const sd of edges) {
                  const [nx, ny] = step2(cell.x, cell.y, sd);
                  if (!map.has(keyOf(nx, ny)) && !frontierSet.has(keyOf(nx, ny))) frontierDelta2 += 1;
                }
              }
              outcome = { distAfter: distsFor(variantForDist), frontierDelta: frontierDelta2 };
              outcomeCache.set(outcomeKey, outcome);
            }
            const distAfter = outcome.distAfter;
            const gain = weightedGain(distAfter);
            const frontierDelta = Math.min(3, Math.max(0, outcome.frontierDelta));
            const revealProb = revealKeys.length ? Math.max(...revealKeys.map((k) => probs[k])) : 0;
            if (!isSaboteur) {
              score = gain + frontierDelta * 0.15;
              if (revealKey) score += revealProb > 0 ? revealProb * 9 + 0.4 : 0.5;
              if (card.path === "deadend") score -= 0.4;
            } else {
              let camo = frontierDelta * 0.1;
              for (const gk of goalKeys) {
                const q = probs[gk] === 1 ? -1.2 : probs[gk] === 0 ? 1 : 0.35;
                camo += q * (cap(distBefore[gk]) - cap(distAfter[gk]));
              }
              if (revealKey) camo += revealProb === 0 ? 0.2 : -revealProb * 6;
              let sabotage = -gain * 1.6;
              if (card.path === "deadend" && gain < 0) sabotage += 0.8;
              sabotage += Math.max(0, -outcome.frontierDelta) * 0.4;
              if (revealKey) sabotage -= revealProb === 0 ? 1.6 : 2 + revealProb * 20;
              score = (1 - w) * camo + w * sabotage;
            }
          }
          candidates.push({ move: { type: "path", cardId: card.id, x: cell.x, y: cell.y, rotated }, score: score + jitter(rng) });
          bestPlacementByCard.set(card.id, Math.max(bestPlacementByCard.get(card.id) ?? -Infinity, score));
        }
      }
    }
  }
  const needsCtx = actionCards.some((c) => c.kind === "break" || c.kind === "repair");
  const ctx = needsCtx ? buildSuspicionCtx(mem, s) : null;
  const others = pub.players.filter((p) => p.id !== bot.id);
  const turnsUntil = (playerId) => {
    const n = s.players.length;
    const mine = s.players.findIndex((p) => p.id === bot.id);
    const theirs = s.players.findIndex((p) => p.id === playerId);
    return (theirs - mine + n) % n;
  };
  for (const card of actionCards) {
    if (card.kind === "repair" && card.tools?.length) {
      const selfBroken = card.tools.filter((t) => bot.broken.includes(t));
      if (selfBroken.length) {
        const hasPlayablePath = pathCards.some((c) => legalCellsFor(c, false).length + legalCellsFor(c, true).length > 0);
        candidates.push({
          move: { type: "action", cardId: card.id, target: { playerId: bot.id, tool: selfBroken.length > 1 ? selfBroken[0] : void 0 } },
          score: (hasPlayablePath ? 3.2 : 2) + jitter(rng)
        });
      }
      if (ctx) {
        for (const p of others) {
          if (p.broken.length !== 1 || !card.tools.includes(p.broken[0])) continue;
          const susp = suspicionInCtx(mem, ctx, p.id);
          const help = ctx.helpTotal.get(p.id) ?? 0;
          if (!isSaboteur) {
            if (susp >= 2.2) continue;
            candidates.push({
              move: { type: "action", cardId: card.id, target: { playerId: p.id } },
              score: 1.1 + help * 0.25 - susp * 0.3 + jitter(rng)
            });
          } else {
            if (susp < 1.2) continue;
            candidates.push({
              move: { type: "action", cardId: card.id, target: { playerId: p.id } },
              score: 1 + susp * 0.35 + jitter(rng)
            });
          }
        }
      }
    } else if (card.kind === "break" && card.tool) {
      if (ctx) {
        const targets = others.filter((p) => !p.broken.includes(card.tool));
        if (!isSaboteur) {
          let best = null;
          for (const p of targets) {
            const susp = suspicionInCtx(mem, ctx, p.id);
            if (susp >= 3 && evidenceOf(mem, ctx, p.id) >= 2 && (!best || susp > best.susp)) best = { id: p.id, susp };
          }
          if (best) {
            candidates.push({
              move: { type: "action", cardId: card.id, target: { playerId: best.id } },
              score: 2.3 + jitter(rng)
            });
          }
        } else {
          let best = null;
          for (const p of targets) {
            const value = (ctx.helpTotal.get(p.id) ?? 0) + (turnsUntil(p.id) <= 1 ? 0.8 : 0) + rng() * 0.5;
            if (!best || value > best.value) best = { id: p.id, value };
          }
          if (best) {
            const help = ctx.helpTotal.get(best.id) ?? 0;
            candidates.push({
              move: { type: "action", cardId: card.id, target: { playerId: best.id } },
              score: (1.3 + help * 0.35) * (0.45 + 0.55 * w) + jitter(rng)
            });
          }
        }
      }
    } else if (card.kind === "map") {
      const unknown = goalKeys.filter((gk) => {
        const c = map.get(gk);
        return c?.kind === "goal" && c.faceDown && priv.mySeenGoals[gk] === void 0;
      });
      if (unknown.length >= 2) {
        const nearest = unknown.reduce((a, b) => cap(distBefore[a]) <= cap(distBefore[b]) ? a : b);
        const bestPlacement = Math.max(0, ...bestPlacementByCard.values());
        const score = cap(distBefore[nearest]) <= 4 ? 1.9 : bestPlacement < 0.4 ? 1.4 : 0.7;
        candidates.push({
          move: { type: "action", cardId: card.id, target: { goalKey: nearest } },
          score: score + jitter(rng)
        });
      }
    } else if (card.kind === "rockfall") {
      let bestCell = null;
      let bestGain = 0;
      const network = networkCells(map);
      for (const c of cells) {
        if (c.kind !== "tunnel") continue;
        if (!network.has(keyOf(c.x, c.y)) && c.path !== "deadend") continue;
        const variant = cells.filter((o) => !(o.x === c.x && o.y === c.y));
        const gain = weightedGain(distsFor(variant));
        const directed = isSaboteur ? -gain : gain;
        if (directed > bestGain) {
          bestGain = directed;
          bestCell = c;
        }
      }
      if (bestCell && bestGain > (isSaboteur ? 0 : 0.4)) {
        candidates.push({
          move: { type: "action", cardId: card.id, target: { x: bestCell.x, y: bestCell.y } },
          score: (isSaboteur ? (1.2 + bestGain * 1.2) * (0.3 + 0.7 * w) : 1.3 + bestGain) + jitter(rng)
        });
      }
    }
  }
  const keepValue = (card) => {
    if (card.kind === "path") {
      const best = bestPlacementByCard.get(card.id);
      if (!isSaboteur) {
        if (card.path === "deadend") return 0.3;
        return best !== void 0 ? 2 + Math.max(0, best) : 1;
      }
      if (card.path === "deadend") return 2;
      return best !== void 0 && best > 0.5 ? 1.5 : 0.5;
    }
    switch (card.kind) {
      case "repair":
        return bot.broken.some((t) => card.tools?.includes(t)) ? 3 : 1.1;
      case "break":
        return isSaboteur ? 2 : 0.8;
      case "rockfall":
        return isSaboteur ? 2 : 1.4;
      case "map": {
        const unknown = goalKeys.filter((gk) => map.get(gk)?.faceDown && priv.mySeenGoals[gk] === void 0).length;
        return unknown >= 2 ? 2.2 : 0.4;
      }
      default:
        return 1;
    }
  };
  let discardCard = hand[0];
  let discardValue = Infinity;
  for (const c of hand) {
    const v = keepValue(c) + rng() * 0.2;
    if (v < discardValue) {
      discardValue = v;
      discardCard = c;
    }
  }
  candidates.push({
    move: { type: "discard", cardId: discardCard.id },
    // A saboteur discarding a passage card starves the shared deck —
    // worth more than a plain pass.
    score: 0.55 + (isSaboteur ? w * 0.3 + (discardCard.kind === "path" && discardCard.path === "passage" ? 0.35 : 0) : 0) + jitter(rng)
  });
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].move;
}
function botPickGold(s, bot, rng = Math.random) {
  const priv = privateState(s, bot);
  const ids = (priv.goldPickCards ?? []).map((c) => c.id).sort();
  if (!ids.length) return "";
  return ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
}
export {
  botPickGold,
  botTurn,
  createBotMemory,
  distToGoal,
  goalProbabilities,
  suspicionScore,
  updateBotMemory
};
