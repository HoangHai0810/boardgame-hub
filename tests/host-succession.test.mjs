// Host-succession tests (2026-12-03): when the host disconnects, the host
// flag must go to a connected HUMAN, never to a bot that happens to sit
// earlier in the player list (host adds bots before a guest joins, then
// drops). A bot host could never press start/next-round for the table.
// Run:
//   for g in the-resistance sushi-go ma-soi uno cheese-thief gian-diep wavelength meo-no love-letter coup saboteur; do
//     client/node_modules/.bin/esbuild client/src/games/$g/hostEngine.ts --bundle --format=esm --outfile=/tmp/host-$g.mjs
//   done
//   node tests/host-succession.test.mjs
import { strict as assert } from 'node:assert';

const GAMES = ['the-resistance', 'sushi-go', 'ma-soi', 'uno', 'cheese-thief', 'gian-diep', 'wavelength', 'meo-no', 'love-letter', 'coup', 'saboteur'];
const hooks = () => ({ sendPub: () => {}, sendPriv: () => {}, sendError: () => {} });
let fails = 0;
const t = (name, fn) => {
  try { fn(); console.log('PASS', name); }
  catch (e) { fails++; console.log('FAIL', name, '-', e.message); }
};

for (const g of GAMES) {
  const { HostEngine } = await import(`/tmp/host-${g}.mjs`);
  const mk = () => {
    const e = new HostEngine('ABCDE', hooks());
    const host = e.addPlayer('p0', 'Host', true);
    e.handle(host, { action: 'addBot' });
    const guest = e.addPlayer('p1', 'Guest', false);
    return { e, host, guest };
  };
  t(`${g}: bot seated before guest`, () => {
    const { e, guest } = mk();
    const botIdx = e.state.players.findIndex(p => p.isBot);
    const guestIdx = e.state.players.findIndex(p => p.id === guest.id);
    assert.ok(botIdx >= 0 && botIdx < guestIdx, `botIdx=${botIdx} guestIdx=${guestIdx}`);
    e.dispose?.();
  });
  t(`${g}: lobby host-drop -> guest becomes host`, () => {
    const { e, host, guest } = mk();
    e.disconnect(host.id);
    const g2 = e.state.players.find(p => p.id === guest.id);
    const bot = e.state.players.find(p => p.isBot);
    assert.equal(g2.isHost, true, 'guest should hold host flag');
    assert.equal(bot.isHost, false, 'bot must not hold host flag');
    e.dispose?.();
  });
  t(`${g}: mid-game host-drop -> guest becomes host`, () => {
    const { e, host, guest } = mk();
    e.state.phase = 'playing';
    e.disconnect(host.id);
    const g2 = e.state.players.find(p => p.id === guest.id);
    const bot = e.state.players.find(p => p.isBot);
    assert.equal(g2.isHost, true, 'guest should hold host flag');
    assert.equal(bot.isHost, false, 'bot must not hold host flag');
    e.dispose?.();
  });
}
console.log(fails ? `\n${fails} FAILURES` : '\nALL PASS');
process.exit(fails ? 1 : 0);
