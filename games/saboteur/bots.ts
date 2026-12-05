// Bot brains for Saboteur — pure decisions, no timers or transport. The
// host engine (client/src/games/saboteur/hostEngine.ts) calls these when
// a bot owes an action, then runs the result through the same validated
// logic functions a human's tap goes through, so a bot can never do
// anything a player in its seat couldn't.
//
// Honesty rule (locked by the permutation test): a bot reads only what
// a human in its seat sees — the public board, public counts (hand
// sizes, broken tools, gold-card counts), the public feed, plus its own
// hand, its own role and the goals it has peeked at with a map card.
// It never reads another player's role or hand, the gold/rock identity
// of a goal it has not peeked at, the deck order, or gold-card values.
// Saboteurs do NOT know each other (unlike Resistance): a saboteur bot
// infers fellow saboteurs from public behaviour and can break the wrong
// player's tools, exactly like a human.
//
// Core ideas:
//  - Distance to a goal: fewest extra path cards needed to connect the
//    mine network to that goal, by 0–1 BFS over (cell, entry side) on
//    the public board. Placed passage cards route by their real edges,
//    dead-ends never route, face-down goals are opaque, and a
//    hypothetical card on an empty cell may connect any sides its
//    neighbours allow (a lower bound — enough to rank moves).
//  - Gold probability per goal from the bot's seat: peeked goals are
//    0/1, revealed rocks are 0, the remaining mass splits evenly over
//    the unknown face-down goals (exactly one gold in three).
//  - Behaviour ledger: folded purely from the public feed (the state
//    keeps 128 entries, a full round). A placement's "help" is scored
//    retrospectively — how much the distance to the nearest plausible
//    goal grows when that card is lifted off the current board — so a
//    ledger rebuilt after a host migration scores identically to one
//    accumulated live.
import {
  GameState, Player, PathCard, ActionCard, Side, Tool, BoardCell, FeedEvent,
  publicState, privateState, availableCellsOnBoard,
  effCardEdges, keyOf, opp,
} from './logic';

/* ---------------- board geometry ---------------- */

const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
const step = (x: number, y: number, s: Side): [number, number] =>
  s === 'top' ? [x, y + 1] : s === 'right' ? [x + 1, y] : s === 'bottom' ? [x, y - 1] : [x - 1, y];

type CellMap = Map<string, BoardCell>;
const toMap = (cells: BoardCell[]): CellMap => new Map(cells.map(c => [keyOf(c.x, c.y), c]));

function cellEdges(c: BoardCell): Side[] {
  if (c.kind === 'start') return [...SIDES];
  if (c.kind === 'goal') return c.faceDown ? [] : [...(c.edges ?? [])];
  return [...(c.edges ?? [])];
}

const DIST_CAP = 20;
const cap = (d: number) => Math.min(d, DIST_CAP);

/** Fewest extra path cards needed to connect the start network to the
 *  goal at `goalKey` (Infinity when the goal is boxed in). A route
 *  "reaches" the goal when a passage card — placed or hypothetical —
 *  faces it from a connected cell, which is exactly the reveal rule. */
export function distToGoal(cells: BoardCell[], goalKey: string): number {
  return distToGoalMap(toMap(cells), goalKey);
}

function distToGoalMap(map: CellMap, goalKey: string): number {
  let minX = -3, maxX = 11, minY = -8, maxY = 8;
  for (const c of map.values()) {
    minX = Math.min(minX, c.x - 1); maxX = Math.max(maxX, c.x + 1);
    minY = Math.min(minY, c.y - 1); maxY = Math.max(maxY, c.y + 1);
  }
  minX = Math.max(minX, -6); maxX = Math.min(maxX, 14);
  minY = Math.max(minY, -10); maxY = Math.min(maxY, 10);
  const inBounds = (x: number, y: number) => x >= minX && x <= maxX && y >= minY && y <= maxY;

  // Exits depend only on the cell, not on how the route entered it (a
  // placed passage card interconnects all its edges; a hypothetical
  // card's allowed exits are fixed by its neighbours), so the BFS state
  // is just the cell. Cache exits per cell for the duration of the BFS.
  const exitsCache = new Map<string, Side[]>();
  const exitsOf = (x: number, y: number): Side[] => {
    const k = keyOf(x, y);
    let exits = exitsCache.get(k);
    if (exits) return exits;
    const cell = map.get(k);
    if (!cell) {
      // Hypothetical card: may face any side whose neighbour does not
      // forbid it (a placed neighbour without an edge toward this cell
      // forbids facing it; face-down goals accept any edge).
      exits = SIDES.filter(s => {
        const [nx, ny] = step(x, y, s);
        const n = map.get(keyOf(nx, ny));
        if (!n) return true;
        if (n.kind === 'goal' && n.faceDown) return true;
        return cellEdges(n).includes(opp(s));
      });
    } else if (cell.kind === 'tunnel' && cell.path === 'deadend') {
      exits = [];
    } else if (cell.kind === 'goal' && cell.faceDown) {
      exits = [];
    } else {
      exits = cellEdges(cell);
    }
    exitsCache.set(k, exits);
    return exits;
  };

  // Dial's algorithm (bucket Dijkstra) over cells; edge costs are 0
  // (into a placed card) or 1 (placing a hypothetical one).
  const dist = new Map<string, number>();
  const buckets = new Map<number, [number, number][]>();
  const push = (cost: number, x: number, y: number) => {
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
      if (dist.get(keyOf(x, y)) !== cost) continue; // stale bucket entry
      for (const s of exitsOf(x, y)) {
        const [nx, ny] = step(x, y, s);
        const nk = keyOf(nx, ny);
        if (nk === goalKey) return cost;
        if (!inBounds(nx, ny)) continue;
        const n = map.get(nk);
        if (!n) {
          push(cost + 1, nx, ny);
        } else if (n.kind === 'goal' && n.faceDown) {
          continue; // never route through an unrevealed goal
        } else if (n.kind === 'tunnel' && n.path === 'deadend') {
          continue; // dead-ends never extend the network
        } else if (cellEdges(n).includes(opp(s))) {
          push(cost, nx, ny);
        }
      }
    }
  }
  return Infinity;
}

/** Tunnel/goal cells reachable from the start through connected
 *  passage edges (dead-ends never extend the network). Rockfall and
 *  ledger-help evaluations only need these plus dead-end cells: a
 *  disconnected passage card sits on no route from the start, so
 *  lifting it changes no distance in practice. */
function networkCells(map: CellMap): Set<string> {
  const visited = new Set<string>([keyOf(0, 0)]);
  const queue: [number, number][] = [[0, 0]];
  while (queue.length) {
    const [x, y] = queue.pop()!;
    const cell = map.get(keyOf(x, y));
    if (!cell) continue;
    if (cell.kind === 'tunnel' && cell.path === 'deadend') continue;
    if (cell.kind === 'goal' && cell.faceDown) continue;
    for (const s of cellEdges(cell)) {
      const [nx, ny] = step(x, y, s);
      const nk = keyOf(nx, ny);
      if (visited.has(nk)) continue;
      const n = map.get(nk);
      if (!n) continue;
      if (n.kind === 'goal' && n.faceDown) continue;
      if (n.kind === 'tunnel' && n.path === 'deadend') continue;
      if (!cellEdges(n).includes(opp(s))) continue;
      visited.add(nk);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

/** Distance to the nearest plausible goal (neutral view for the
 *  ledger: every face-down goal counts, revealed rocks do not). */
function neutralDist(map: CellMap, goalKeys: string[]): number {
  let best = Infinity;
  for (const gk of goalKeys) {
    const cell = map.get(gk);
    if (cell?.kind === 'goal' && cell.faceDown) best = Math.min(best, distToGoalMap(map, gk));
  }
  return best;
}

/* ---------------- gold probabilities ---------------- */

/** P(goal is gold) per goal key, from this bot's seat. */
export function goalProbabilities(s: GameState, bot: Player): Record<string, number> {
  const pub = publicState(s);
  const priv = privateState(s, bot);
  const probs: Record<string, number> = {};
  let known = 0;
  const unknown: string[] = [];
  for (const c of pub.board) {
    if (c.kind !== 'goal') continue;
    const k = keyOf(c.x, c.y);
    if (!c.faceDown) { probs[k] = c.isGold ? 1 : 0; if (c.isGold) known = 1; continue; }
    const seen = priv.mySeenGoals[k];
    if (seen === 'gold') { probs[k] = 1; known = 1; }
    else if (seen === 'rock') probs[k] = 0;
    else unknown.push(k);
  }
  const rest = unknown.length ? (1 - known) / unknown.length : 0;
  for (const k of unknown) probs[k] = rest;
  return probs;
}

/* ---------------- behaviour ledger ---------------- */

export interface PlayerBehavior {
  /** place-path events (cell key; the card may later be rockfalled). */
  placements: string[];
  /** break events (victim ids). */
  breaks: string[];
  /** repair events (victim ids). */
  repairs: string[];
  /** rockfall events (cell keys). */
  rockfalls: string[];
  /** map events (goal keys). */
  maps: string[];
  discards: number;
  rocksOpened: number;
}

export interface BotMemory {
  round: number;
  players: Record<string, PlayerBehavior>;
  /** Feed entries already folded in (by reference). */
  lastFeed: FeedEvent[];
}

export function createBotMemory(): BotMemory {
  return { round: -1, players: {}, lastFeed: [] };
}

function rec(mem: BotMemory, id: string): PlayerBehavior {
  let r = mem.players[id];
  if (!r) {
    r = { placements: [], breaks: [], repairs: [], rockfalls: [], maps: [], discards: 0, rocksOpened: 0 };
    mem.players[id] = r;
  }
  return r;
}

function applyFeed(mem: BotMemory, e: FeedEvent): void {
  if (!e.actorId) return;
  const r = rec(mem, e.actorId);
  switch (e.kind) {
    case 'place-path': if (e.targetId) r.placements.push(e.targetId); break;
    case 'break': if (e.targetId) r.breaks.push(e.targetId); break;
    case 'repair': if (e.targetId) r.repairs.push(e.targetId); break;
    case 'rockfall': if (e.targetId) r.rockfalls.push(e.targetId); break;
    case 'map': if (e.targetId) r.maps.push(e.targetId); break;
    case 'discard': r.discards += 1; break;
    case 'goal-rock': r.rocksOpened += 1; break;
    default: break;
  }
}

/** Fold every feed entry the ledger has not seen yet into the memory.
 *  Called by the host on every broadcast. A round change resets the
 *  ledger (roles are redealt); a restored state (host migration)
 *  rebuilds from the state feed, whose 128-entry retention covers a
 *  full round. Saboteur's feed is chronological (oldest first). */
export function updateBotMemory(mem: BotMemory, s: GameState): void {
  if (mem.round !== s.round) {
    mem.round = s.round;
    mem.players = {};
    mem.lastFeed = [];
  }
  const seen = new Set(mem.lastFeed);
  // The feed survives across rounds (128-entry retention), so fold only
  // events from this round's 'round-start' onward — last round's
  // behaviour says nothing about this round's secret roles.
  let startIdx = 0;
  for (let i = s.feed.length - 1; i >= 0; i--) {
    if (s.feed[i].kind === 'round-start') { startIdx = i + 1; break; }
  }
  for (let i = startIdx; i < s.feed.length; i++) {
    if (!seen.has(s.feed[i])) applyFeed(mem, s.feed[i]);
  }
  mem.lastFeed = [...s.feed];
}

/* ---------------- suspicion (per-decision context) ---------------- */

interface SuspicionCtx {
  map: CellMap;
  goalKeys: string[];
  /** Retrospective help per placed cell still on the board. */
  helpByCell: Map<string, number>;
  frontier: Set<string>;
  helpTotal: Map<string, number>;
}

function buildSuspicionCtx(mem: BotMemory, s: GameState): SuspicionCtx {
  const pub = publicState(s);
  const map = toMap(pub.board);
  const goalKeys = pub.board.filter(c => c.kind === 'goal').map(c => keyOf(c.x, c.y));
  const base = cap(neutralDist(map, goalKeys));
  const helpByCell = new Map<string, number>();
  const network = networkCells(map);
  const placedCells = new Set<string>();
  for (const r of Object.values(mem.players)) for (const k of r.placements) placedCells.add(k);
  for (const k of placedCells) {
    const cell = map.get(k);
    if (!cell) continue; // rockfalled away — no retrospective help
    if (!network.has(k) && cell.path !== 'deadend') continue; // off-network: lifting it moves no distance
    const without = new Map(map);
    without.delete(k);
    helpByCell.set(k, cap(neutralDist(without, goalKeys)) - base);
  }
  const frontier = new Set(availableCellsOnBoard(pub.board).map(c => keyOf(c.x, c.y)));
  const helpTotal = new Map<string, number>();
  for (const [id, r] of Object.entries(mem.players)) {
    let total = 0;
    for (const k of r.placements) total += helpByCell.get(k) ?? 0;
    helpTotal.set(id, total);
  }
  return { map, goalKeys, helpByCell, frontier, helpTotal };
}

const LEADER_HELP = 1.5;

/** Harmful-act count for a player (placements that hurt, breaks of
 *  leaders, frontier rockfalls). A miner bot demands at least 2 before
 *  it will break anyone's tools — one clumsy card is not evidence. */
function evidenceOf(mem: BotMemory, ctx: SuspicionCtx, playerId: string): number {
  const r = mem.players[playerId];
  if (!r) return 0;
  let n = 0;
  for (const k of r.placements) if ((ctx.helpByCell.get(k) ?? 0) <= -0.5) n += 1;
  for (const v of r.breaks) if ((ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP) n += 1;
  for (const k of r.rockfalls) if (ctx.frontier.has(k)) n += 1;
  return n;
}

function suspicionInCtx(mem: BotMemory, ctx: SuspicionCtx, playerId: string): number {
  const r = mem.players[playerId];
  if (!r) return 0;
  let score = 0;
  let negHelp = 0;
  for (const k of r.placements) {
    const h = ctx.helpByCell.get(k) ?? 0;
    if (h < 0) negHelp += h;
    const cell = ctx.map.get(k);
    // A dead-end stub parked against a face-down goal is the classic
    // stall: it occupies the cell a passage card needs.
    if (cell?.kind === 'tunnel' && cell.path === 'deadend') {
      const nearGoal = SIDES.some(sd => {
        const [nx, ny] = step(cell.x, cell.y, sd);
        const n = ctx.map.get(keyOf(nx, ny));
        return n?.kind === 'goal' && n.faceDown;
      });
      if (nearGoal) score += 0.8;
    }
  }
  score += -negHelp * 1.1;
  for (const v of r.breaks) score += (ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP ? 1.5 : 0.6;
  for (const k of r.rockfalls) score += ctx.frontier.has(k) ? 1.3 : 0.5;
  for (const v of r.repairs) score -= (ctx.helpTotal.get(v) ?? 0) >= LEADER_HELP ? 1.0 : 0.4;
  score += r.maps.length * 0.1 + r.discards * 0.04;
  score -= Math.max(0, ctx.helpTotal.get(playerId) ?? 0) * 0.35;
  score -= r.rocksOpened * 0.4;
  return score;
}

/** How much `playerId` looks like a saboteur from public behaviour. */
export function suspicionScore(mem: BotMemory, s: GameState, playerId: string): number {
  return suspicionInCtx(mem, buildSuspicionCtx(mem, s), playerId);
}

/* ---------------- turn decision ---------------- */

export type BotMove =
  | { type: 'path'; cardId: string; x: number; y: number; rotated: boolean }
  | { type: 'action'; cardId: string; target: { playerId?: string; tool?: Tool; goalKey?: string; x?: number; y?: number } }
  | { type: 'discard'; cardId: string };

interface Candidate { move: BotMove; score: number }

const jitter = (rng: () => number) => (rng() - 0.5) * 0.3;

export function botTurn(s: GameState, bot: Player, mem: BotMemory, rng: () => number = Math.random): BotMove {
  const pub = publicState(s);
  const priv = privateState(s, bot);
  const hand = priv.myHand;
  if (!hand.length) return { type: 'discard', cardId: '' };
  const isSaboteur = priv.myRole === 'saboteur';
  const cells = pub.board;
  const map = toMap(cells);
  const probs = goalProbabilities(s, bot);
  const goalKeys = Object.keys(probs);
  const distBefore: Record<string, number> = {};
  for (const gk of goalKeys) distBefore[gk] = distToGoalMap(map, gk);
  const frontierCells = availableCellsOnBoard(cells);
  const frontierSet = new Set(frontierCells.map(c => keyOf(c.x, c.y)));
  const progress = Math.min(...goalKeys.filter(gk => probs[gk] > 0).map(gk => cap(distBefore[gk])), DIST_CAP);
  const deckEmpty = pub.deckCount === 0;
  // Saboteur camouflage weight: 0 = play like a miner, 1 = full sabotage.
  const w = progress <= 3 || deckEmpty ? 1 : progress <= 5 ? 0.6 : progress <= 7 ? 0.3 : 0.15;

  // Legal placement cells for a card, computed against the frontier set
  // computed once (logic's legalCellsOnBoard recomputes availability
  // per cell — same answer, far slower). Fit rule mirrors
  // canPlaceOnBoard: every placed neighbour's edge must match.
  const legalCellsFor = (card: PathCard, rotated: boolean): { x: number; y: number }[] => {
    const edges = effCardEdges(card, rotated);
    return frontierCells.filter(({ x, y }) => {
      for (const sd of SIDES) {
        const [nx, ny] = step(x, y, sd);
        const n = map.get(keyOf(nx, ny));
        if (!n) continue;
        if (n.kind === 'goal' && n.faceDown) continue;
        if (edges.includes(sd) !== cellEdges(n).includes(opp(sd))) return false;
      }
      return true;
    });
  };

  const weightedGain = (distAfter: Record<string, number>) => {
    let g = 0;
    for (const gk of goalKeys) if (probs[gk] > 0) g += probs[gk] * (cap(distBefore[gk]) - cap(distAfter[gk]));
    return g;
  };
  const distsFor = (variant: BoardCell[]) => {
    const vm = toMap(variant);
    const out: Record<string, number> = {};
    for (const gk of goalKeys) out[gk] = probs[gk] > 0 ? distToGoalMap(vm, gk) : distBefore[gk];
    return out;
  };

  const candidates: Candidate[] = [];
  const pathCards = hand.filter((c): c is PathCard => c.kind === 'path');
  const actionCards = hand.filter((c): c is ActionCard => c.kind !== 'path');
  const canPlace = bot.broken.length === 0;

  /* --- path placements --- */
  let bestPlacementByCard = new Map<string, number>();
  if (canPlace) {
    const seenCand = new Set<string>();
    // Distance/frontier outcomes depend only on (cell, edges, path
    // kind), not on which physical card instance is played — cache
    // them across duplicate hand cards.
    const outcomeCache = new Map<string, { distAfter: Record<string, number>; frontierDelta: number }>();
    for (const card of pathCards) {
      for (const rotated of [false, true]) {
        const edges = effCardEdges(card, rotated);
        const edgesKey = [...edges].sort().join('');
        for (const cell of legalCellsFor(card, rotated)) {
          const candKey = `${card.id}|${cell.x},${cell.y}|${edgesKey}`;
          if (seenCand.has(candKey)) continue;
          seenCand.add(candKey);
          const variant: BoardCell[] = [...cells, { x: cell.x, y: cell.y, kind: 'tunnel', path: card.path, edges }];
          // Reveal check: a passage card facing a face-down goal opens
          // it — a card at (8,±1) can face two goals at once, and the
          // logic reveals every goal it faces.
          const revealKeys: string[] = [];
          if (card.path === 'passage') {
            for (const sd of edges) {
              const [gx, gy] = step(cell.x, cell.y, sd);
              const g = map.get(keyOf(gx, gy));
              if (g?.kind === 'goal' && g.faceDown) revealKeys.push(keyOf(gx, gy));
            }
          }
          const revealKey = revealKeys[0] ?? null;
          const revealsKnownGold = revealKeys.some(k => probs[k] === 1);
          let score: number;
          if (revealsKnownGold && !isSaboteur) {
            score = 100; // known gold: win the round now
          } else if (revealsKnownGold && isSaboteur) {
            score = -100; // never hand the miners a gold the bot knows
          } else {
            let variantForDist = variant;
            if (revealKeys.length) {
              // Assume rock for distance purposes (gold is priced into
              // the reveal bonus). A revealed goal keeps only the
              // connection it was opened from — its other edge is
              // unknown to the bot.
              variantForDist = variant.map(c => {
                const k = keyOf(c.x, c.y);
                if (!revealKeys.includes(k)) return c;
                const facing = SIDES.find(sd => { const [nx, ny] = step(cell.x, cell.y, sd); return nx === c.x && ny === c.y; })!;
                return { ...c, faceDown: false, isGold: false, edges: [opp(facing)] };
              });
            }
            const outcomeKey = `${cell.x},${cell.y}|${edgesKey}|${card.path}|${revealKeys.join(';')}`;
            let outcome = outcomeCache.get(outcomeKey);
            if (!outcome) {
              // Frontier change without a full availability walk: the
              // placed cell leaves the frontier; a passage card adds
              // its empty exit cells that were not already frontier.
              let frontierDelta = -1;
              if (card.path === 'passage') {
                for (const sd of edges) {
                  const [nx, ny] = step(cell.x, cell.y, sd);
                  if (!map.has(keyOf(nx, ny)) && !frontierSet.has(keyOf(nx, ny))) frontierDelta += 1;
                }
              }
              outcome = { distAfter: distsFor(variantForDist), frontierDelta };
              outcomeCache.set(outcomeKey, outcome);
            }
            const distAfter = outcome.distAfter;
            const gain = weightedGain(distAfter);
            const frontierDelta = Math.min(3, Math.max(0, outcome.frontierDelta));
            const revealProb = revealKeys.length ? Math.max(...revealKeys.map(k => probs[k])) : 0;
            if (!isSaboteur) {
              score = gain + frontierDelta * 0.15;
              if (revealKey) score += revealProb > 0 ? revealProb * 9 + 0.4 : 0.5;
              if (card.path === 'deadend') score -= 0.4; // miners rarely want dead-ends down
            } else {
              // Camouflage: steer toward known rock / the middle, away
              // from known gold. Sabotage: push the gold distance up.
              let camo = frontierDelta * 0.1;
              for (const gk of goalKeys) {
                const q = probs[gk] === 1 ? -1.2 : probs[gk] === 0 ? 1.0 : 0.35;
                camo += q * (cap(distBefore[gk]) - cap(distAfter[gk]));
              }
              if (revealKey) camo += revealProb === 0 ? 0.2 : -revealProb * 6;
              let sabotage = -gain * 1.6;
              if (card.path === 'deadend' && gain < 0) sabotage += 0.8;
              // Shrinking the frontier (a dead-end parked on it) starves
              // the miners of route options even when the optimistic
              // distance lower bound does not move.
              sabotage += Math.max(0, -outcome.frontierDelta) * 0.4;
              if (revealKey) sabotage -= revealProb === 0 ? 1.6 : 2 + revealProb * 20;
              score = (1 - w) * camo + w * sabotage;
            }
          }
          candidates.push({ move: { type: 'path', cardId: card.id, x: cell.x, y: cell.y, rotated }, score: score + jitter(rng) });
          bestPlacementByCard.set(card.id, Math.max(bestPlacementByCard.get(card.id) ?? -Infinity, score));
        }
      }
    }
  }

  /* --- suspicion context (only when break/repair cards are in hand) --- */
  const needsCtx = actionCards.some(c => c.kind === 'break' || c.kind === 'repair');
  const ctx = needsCtx ? buildSuspicionCtx(mem, s) : null;
  const others = pub.players.filter(p => p.id !== bot.id);
  const turnsUntil = (playerId: string) => {
    const n = s.players.length;
    const mine = s.players.findIndex(p => p.id === bot.id);
    const theirs = s.players.findIndex(p => p.id === playerId);
    return (theirs - mine + n) % n;
  };

  /* --- action cards --- */
  for (const card of actionCards) {
    if (card.kind === 'repair' && card.tools?.length) {
      // Self-repair first when broken (it reopens path play next turn).
      // A double repair with both tools broken must name the tool.
      const selfBroken = card.tools.filter(t => bot.broken.includes(t));
      if (selfBroken.length) {
        const hasPlayablePath = pathCards.some(c => legalCellsFor(c, false).length + legalCellsFor(c, true).length > 0);
        candidates.push({
          move: { type: 'action', cardId: card.id, target: { playerId: bot.id, tool: selfBroken.length > 1 ? selfBroken[0] : undefined } },
          score: (hasPlayablePath ? 3.2 : 2.0) + jitter(rng),
        });
      }
      // Repair another player only when it fully unlocks them (exactly
      // one broken tool, and this card fixes it).
      if (ctx) {
        for (const p of others) {
          if (p.broken.length !== 1 || !card.tools.includes(p.broken[0])) continue;
          const susp = suspicionInCtx(mem, ctx, p.id);
          const help = ctx.helpTotal.get(p.id) ?? 0;
          if (!isSaboteur) {
            if (susp >= 2.2) continue; // don't unlock a likely saboteur
            candidates.push({
              move: { type: 'action', cardId: card.id, target: { playerId: p.id } },
              score: 1.1 + help * 0.25 - susp * 0.3 + jitter(rng),
            });
          } else {
            if (susp < 1.2) continue; // only unlock a likely fellow saboteur
            candidates.push({
              move: { type: 'action', cardId: card.id, target: { playerId: p.id } },
              score: 1.0 + susp * 0.35 + jitter(rng),
            });
          }
        }
      }
    } else if (card.kind === 'break' && card.tool) {
      if (ctx) {
        const targets = others.filter(p => !p.broken.includes(card.tool!));
        if (!isSaboteur) {
          // Miners break only on strong evidence (suspicion + ≥2
          // harmful acts) — early-round clumsiness is not proof, and a
          // 3–4 player round may have no saboteur at all.
          let best: { id: string; susp: number } | null = null;
          for (const p of targets) {
            const susp = suspicionInCtx(mem, ctx, p.id);
            if (susp >= 3.0 && evidenceOf(mem, ctx, p.id) >= 2 && (!best || susp > best.susp)) best = { id: p.id, susp };
          }
          if (best) {
            candidates.push({
              move: { type: 'action', cardId: card.id, target: { playerId: best.id } },
              score: 2.3 + jitter(rng),
            });
          }
        } else {
          // Break the mine's leader (most retrospective help), sooner
          // if their turn is near. Quiet early, loud late.
          let best: { id: string; value: number } | null = null;
          for (const p of targets) {
            const value = (ctx.helpTotal.get(p.id) ?? 0) + (turnsUntil(p.id) <= 1 ? 0.8 : 0) + rng() * 0.5;
            if (!best || value > best.value) best = { id: p.id, value };
          }
          if (best) {
            const help = ctx.helpTotal.get(best.id) ?? 0;
            candidates.push({
              move: { type: 'action', cardId: card.id, target: { playerId: best.id } },
              score: (1.3 + help * 0.35) * (0.45 + 0.55 * w) + jitter(rng),
            });
          }
        }
      }
    } else if (card.kind === 'map') {
      const unknown = goalKeys.filter(gk => {
        const c = map.get(gk);
        return c?.kind === 'goal' && c.faceDown && priv.mySeenGoals[gk] === undefined;
      });
      if (unknown.length >= 2) {
        const nearest = unknown.reduce((a, b) => (cap(distBefore[a]) <= cap(distBefore[b]) ? a : b));
        const bestPlacement = Math.max(0, ...bestPlacementByCard.values());
        const score = cap(distBefore[nearest]) <= 4 ? 1.9 : bestPlacement < 0.4 ? 1.4 : 0.7;
        candidates.push({
          move: { type: 'action', cardId: card.id, target: { goalKey: nearest } },
          score: score + jitter(rng),
        });
      }
    } else if (card.kind === 'rockfall') {
      let bestCell: BoardCell | null = null;
      let bestGain = 0;
      const network = networkCells(map);
      for (const c of cells) {
        if (c.kind !== 'tunnel') continue;
        if (!network.has(keyOf(c.x, c.y)) && c.path !== 'deadend') continue;
        const variant = cells.filter(o => !(o.x === c.x && o.y === c.y));
        const gain = weightedGain(distsFor(variant));
        const directed = isSaboteur ? -gain : gain;
        if (directed > bestGain) { bestGain = directed; bestCell = c; }
      }
      if (bestCell && bestGain > (isSaboteur ? 0 : 0.4)) {
        candidates.push({
          move: { type: 'action', cardId: card.id, target: { x: bestCell.x, y: bestCell.y } },
          score: (isSaboteur ? (1.2 + bestGain * 1.2) * (0.3 + 0.7 * w) : 1.3 + bestGain) + jitter(rng),
        });
      }
    }
  }

  /* --- discard (least valuable card for this role) --- */
  const keepValue = (card: PathCard | ActionCard): number => {
    if (card.kind === 'path') {
      const best = bestPlacementByCard.get(card.id);
      if (!isSaboteur) {
        if (card.path === 'deadend') return 0.3;
        return best !== undefined ? 2 + Math.max(0, best) : 1.0;
      }
      if (card.path === 'deadend') return 2.0;
      return best !== undefined && best > 0.5 ? 1.5 : 0.5; // starve the miners of useful passages
    }
    switch (card.kind) {
      case 'repair': return bot.broken.some(t => card.tools?.includes(t)) ? 3 : 1.1;
      case 'break': return isSaboteur ? 2.0 : 0.8;
      case 'rockfall': return isSaboteur ? 2.0 : 1.4;
      case 'map': {
        const unknown = goalKeys.filter(gk => map.get(gk)?.faceDown && priv.mySeenGoals[gk] === undefined).length;
        return unknown >= 2 ? 2.2 : 0.4;
      }
      default: return 1;
    }
  };
  let discardCard = hand[0];
  let discardValue = Infinity;
  for (const c of hand) {
    const v = keepValue(c) + rng() * 0.2;
    if (v < discardValue) { discardValue = v; discardCard = c; }
  }
  candidates.push({
    move: { type: 'discard', cardId: discardCard.id },
    // A saboteur discarding a passage card starves the shared deck —
    // worth more than a plain pass.
    score: 0.55 + (isSaboteur ? w * 0.3 + (discardCard.kind === 'path' && discardCard.path === 'passage' ? 0.35 : 0) : 0) + jitter(rng),
  });

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].move;
}

/* ---------------- gold pick ---------------- */

/** Blind pick by card id only — the picker never sees values, and
 *  sorting the ids first keeps the choice independent of the hidden
 *  value assignment (locked by the permutation test). */
export function botPickGold(s: GameState, bot: Player, rng: () => number = Math.random): string {
  const priv = privateState(s, bot);
  const ids = (priv.goldPickCards ?? []).map(c => c.id).sort();
  if (!ids.length) return '';
  return ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
}
