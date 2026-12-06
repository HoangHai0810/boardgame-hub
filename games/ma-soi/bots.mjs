// games/ma-soi/logic.ts
var alive = (s) => s.players.filter((p) => p.alive);
var wolvesAlive = (s) => s.players.filter((p) => p.alive && p.role === "wolf");

// games/ma-soi/bots.ts
var pick = (arr, rng) => arr.length ? arr[Math.floor(rng() * arr.length)] : null;
function botWolfPick(s, bot, rng = Math.random) {
  const pack = wolvesAlive(s).filter((p) => p.id !== bot.id && p.wolfPick);
  if (pack.length) return pack[0].wolfPick;
  const prey = alive(s).filter((p) => p.role !== "wolf");
  return pick(prey, rng)?.id ?? null;
}
function botSeerPeek(s, bot, rng = Math.random) {
  const seen = new Set(bot.seerPeeks.map((x) => x.targetId));
  const opts = alive(s).filter((p) => p.id !== bot.id && !seen.has(p.id));
  return pick(opts, rng)?.id ?? null;
}
function botGuardPick(s, bot, rng = Math.random) {
  const opts = alive(s).filter((p) => p.id !== bot.guardianLastTarget);
  return pick(opts, rng)?.id ?? null;
}
function botWitch(s, bot, rng = Math.random) {
  if (s.wolfTarget && bot.witchSaveLeft && rng() < 0.65) return { action: "save" };
  if (bot.witchKillLeft && s.night >= 3 && alive(s).length <= 5 && rng() < 0.25) {
    const victim = pick(alive(s).filter((p) => p.id !== bot.id), rng);
    if (victim) return { action: "kill", targetId: victim.id };
  }
  return { action: "pass" };
}
function botHunterShot(s, bot, rng = Math.random) {
  return pick(alive(s).filter((p) => p.id !== bot.id), rng)?.id ?? null;
}
function botVote(s, bot, rng = Math.random) {
  if (bot.role === "seer") {
    const known = bot.seerPeeks.filter((x) => {
      const t = s.players.find((p) => p.id === x.targetId);
      return x.isWolf && t?.alive;
    });
    if (known.length) return known[0].targetId;
  }
  if (bot.role === "wolf") {
    const packVote = wolvesAlive(s).find((p) => p.id !== bot.id && p.vote && p.vote !== bot.id);
    if (packVote?.vote) return packVote.vote;
    const prey = alive(s).filter((p) => p.role !== "wolf");
    return pick(prey, rng)?.id ?? null;
  }
  return pick(alive(s).filter((p) => p.id !== bot.id), rng)?.id ?? null;
}
export {
  botGuardPick,
  botHunterShot,
  botSeerPeek,
  botVote,
  botWitch,
  botWolfPick
};
