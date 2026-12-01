// Focused short probe: Ma Soi reveal (RoleCard strip fix), Sushi Go!
// bot lobby + first pick, Resistance 7p lobby. Local dist on 4173.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { Aedes } from 'aedes';
import wsStream from 'websocket-stream';
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = '/home/hatch/workspace/cheese-thief-game/loop/resistance-bots';
const results = [];
const t = (name, ok, extra = '') => { results.push([name, ok]); console.log(ok ? 'PASS' : 'FAIL', name, extra); };

const aedes = await Aedes.createBroker();
const srv = createServer();
wsStream.createServer({ server: srv }, aedes.handle);
await new Promise(r => srv.listen(9032, r));
const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
const base = g => `http://127.0.0.1:4173/?game=${g}&broker=ws://127.0.0.1:9032`;
async function fit(p, label) {
  const m = await p.evaluate(() => {
    const el = document.querySelector('.max-w-3xl') || document.body;
    return { bottom: Math.round(el.getBoundingClientRect().bottom), vh: window.innerHeight };
  });
  t(`fit ${label}`, m.bottom <= m.vh + 2, `bottom=${m.bottom} vh=${m.vh}`);
}
async function enter(p, name) {
  await p.locator('input').first().fill(name); await sleep(300);
  await p.locator('button').filter({ hasText: /tạo phòng|create room/i }).first().click({ timeout: 6000 });
  await sleep(1300);
}

// Ma Soi reveal laptop + phone
for (const [label, vp] of [['laptop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR masoi', e.message));
  await p.goto(base('ma-soi'), { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  await enter(p, 'Hải');
  for (let i = 0; i < 5; i++) {
    await p.locator('button').filter({ hasText: /Thêm bot|Add bot/ }).first().click({ timeout: 4000 }).catch(() => {});
    await sleep(400);
  }
  await p.locator('button').filter({ hasText: /Bắt đầu|Start/ }).first().click({ timeout: 4000 }).catch(() => {});
  await sleep(2200);
  const txt = await p.evaluate(() => document.body.innerText);
  t(`ma-soi reveal reached ${label}`, /Che màn hình|VAI BÍ MẬT|YOUR SECRET ROLE/.test(txt));
  await p.screenshot({ path: `${OUT}/08-masoi-role-${label}.png` });
  await fit(p, `ma-soi reveal ${label}`);
  await ctx.close().catch(() => {});
}

// Sushi Go! bot lobby + first pick, phone
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR sushi', e.message));
  await p.goto(base('sushi-go'), { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  await enter(p, 'Hải');
  for (let i = 0; i < 2; i++) { await p.locator('[data-testid="add-bot"]').click({ timeout: 4000 }); await sleep(400); }
  const lt = await p.evaluate(() => document.body.innerText);
  t('sushi lobby shows bots', lt.includes('Bot An') && lt.includes('BOT'));
  await p.screenshot({ path: `${OUT}/09-sushi-lobby-phone.png` });
  await fit(p, 'sushi lobby phone');
  await p.locator('button').filter({ hasText: /Chia bài|Deal the cards/ }).first().click({ timeout: 4000 });
  await sleep(1800);
  const cards = p.locator('[data-testid="hand-card"]');
  const n = await cards.count().catch(() => 0);
  t('sushi hand dealt', n > 0, `cards=${n}`);
  await p.screenshot({ path: `${OUT}/10-sushi-playing-phone.png` });
  await fit(p, 'sushi playing phone');
  await ctx.close().catch(() => {});
}

// Resistance 7p lobby fit phone (mission-4 double-fail context)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(base('the-resistance'), { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  await enter(p, 'Hải');
  for (let i = 0; i < 6; i++) { await p.locator('[data-testid="add-bot"]').click({ timeout: 4000 }); await sleep(320); }
  const txt = await p.evaluate(() => document.body.innerText);
  t('7p lobby split 4/3', txt.includes('7 người') && txt.includes('4 Kháng chiến') && txt.includes('3 Điệp viên'));
  await p.screenshot({ path: `${OUT}/12-lobby-7p-phone.png` });
  await fit(p, 'resistance lobby 7p phone');
  await ctx.close().catch(() => {});
}

const fails = results.filter(r => !r[1]);
console.log(`\n${results.length - fails.length}/${results.length} PASS`);
await browser.close().catch(() => {});
srv.close();
process.exit(fails.length ? 1 : 0);
