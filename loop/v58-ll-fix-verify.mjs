// v58 Love Letter dead-space fix verification. Own aedes broker on 9043.
// Laptop 1280x800 landing + lobby (1p & 3p), phone 390x844 landing + lobby,
// help modal, quick game to table. Screenshots + measurements to loop/.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { Aedes } from 'aedes';
import wsStream from 'websocket-stream';

const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4173/?game=love-letter&broker=ws://127.0.0.1:9043';
const LOOP = '/home/hatch/workspace/cheese-thief-game/loop/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const aedes = await Aedes.createBroker();
const srv = createServer();
wsStream.createServer({ server: srv }, aedes.handle);
await new Promise((r) => srv.listen(9043, r));
log('broker on 9043');

const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });

const measure = (page) => page.evaluate(() => {
  const vh = window.innerHeight, vw = window.innerWidth;
  const de = document.documentElement;
  let deepest = null, deepestInView = null;
  const nearBottom = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.bottom <= 0 || r.top >= vh + 2000) continue;
    const info = { tag: el.tagName, cls: (el.className && el.className.baseVal === undefined ? String(el.className) : '').slice(0, 120), txt: (el.textContent || '').trim().slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    if (!deepest || r.bottom > deepest.bottom) deepest = info;
    if (r.bottom <= vh + 1 && (!deepestInView || r.bottom > deepestInView.bottom)) deepestInView = info;
    if (r.bottom >= vh - 160 && r.bottom <= vh + 1) nearBottom.push(info);
  }
  // inner content container bottom (per AGENTS.md lesson)
  const inner = document.querySelector('.max-w-3xl');
  const innerBottom = inner ? Math.round(inner.getBoundingClientRect().bottom) : null;
  return { vw, vh, scrollH: de.scrollHeight, bodyScrollH: document.body.scrollHeight, scrollW: de.scrollWidth, overflowY: de.scrollHeight - vh, overflowX: de.scrollWidth - vw, deepest, deepestInView, innerBottom, nearBottom: nearBottom.slice(-8) };
});

const report = (label, m) => {
  log(`== ${label} ==`);
  log(`  viewport ${m.vw}x${m.vh} scrollH=${m.scrollH} bodyScrollH=${m.bodyScrollH} overflowY=${m.overflowY}px overflowX=${m.overflowX}px innerContainerBottom=${m.innerBottom}`);
  log(`  deepest overall: bottom=${m.deepest?.bottom} <${m.deepest?.tag} class="${m.deepest?.cls}" txt="${m.deepest?.txt}">`);
  log(`  deepest in-view: bottom=${m.deepestInView?.bottom} <${m.deepestInView?.tag} class="${m.deepestInView?.cls}" txt="${m.deepestInView?.txt}">`);
  log(`  near-bottom elements (bottom in [vh-160, vh]):`);
  for (const e of m.nearBottom) log(`    bottom=${e.bottom} top=${e.top} <${e.tag} class="${e.cls}" txt="${e.txt}">`);
};

// ---------- LAPTOP 1280x800 ----------
const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const lap = await ctxL.newPage();
lap.on('pageerror', (e) => log('PAGEERROR laptop', e.message));
await lap.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const mLand = await measure(lap); report('LAPTOP LANDING', mLand);
await lap.screenshot({ path: LOOP + 'v58-ll-fix-landing-laptop.png' });
// strip check: any element mentioning card names near bottom? count visible card-face-ish imgs
const stripInfo = await lap.evaluate(() => {
  const txt = document.body.innerText;
  const names = ['Vệ Binh', 'Linh Mục', 'Nam Tước', 'Hầu Gái', 'Hoàng Tử', 'Quốc Vương', 'Nữ Bá Tước', 'Công Chúa'];
  return { namesPresent: names.filter((n) => txt.includes(n)), bodyLen: txt.length };
});
log('  strip name check on landing:', JSON.stringify(stripInfo));

// help modal
const btns = await lap.locator('button').allTextContents();
log('  landing buttons:', JSON.stringify(btns));
const helpBtn = lap.getByRole('button', { name: /hướng dẫn|luật chơi|giúp|help/i }).first();
if (await helpBtn.count()) {
  await helpBtn.click().catch((e) => log('  help click failed', e.message));
  await sleep(800);
  await lap.screenshot({ path: LOOP + 'v58-ll-fix-help-laptop.png' });
  const helpTxt = await lap.evaluate(() => document.body.innerText.slice(0, 300));
  log('  help modal opened, body starts:', JSON.stringify(helpTxt.replace(/\n/g, ' | ')));
  await lap.keyboard.press('Escape').catch(() => {});
  await lap.getByRole('button', { name: /đóng|đã hiểu|ok/i }).first().click().catch(() => {});
  await sleep(500);
} else log('  HELP BUTTON NOT FOUND on landing');

// create room -> lobby 1 player
await lap.locator('input').first().fill('VA');
await lap.getByRole('button', { name: /Tạo Phòng/ }).click();
await lap.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const mLobby1 = await measure(lap); report('LAPTOP LOBBY 1P', mLobby1);
await lap.screenshot({ path: LOOP + 'v58-ll-fix-lobby1-laptop.png' });
// hero panel geometry in 1p state
const hero = await lap.evaluate(() => {
  const els = [...document.querySelectorAll('div,section')].filter((e) => /MÃ PHÒNG/.test(e.textContent || '') && e.children.length < 30);
  const el = els.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0];
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
});
log('  hero-ish panel (1p):', JSON.stringify(hero));

// add 2 bots -> lobby 3 players
for (let i = 0; i < 2; i++) {
  await lap.getByRole('button', { name: 'Thêm bot' }).click({ timeout: 5000 }).catch((e) => log('  add bot failed', e.message));
  await sleep(1200);
}
await sleep(800);
const mLobby3 = await measure(lap); report('LAPTOP LOBBY 3P', mLobby3);
await lap.screenshot({ path: LOOP + 'v58-ll-fix-lobby3-laptop.png' });

// start game -> table
await lap.locator('[data-testid="pill-turnSeconds"][data-val="30"]').click().catch(() => {});
await sleep(400);
await lap.getByText('Chia bài, bắt đầu!').click({ timeout: 5000 }).catch((e) => log('  start failed', e.message));
await sleep(2500);
const tableTxt = await lap.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400));
log('  table text:', JSON.stringify(tableTxt));
const mTable = await measure(lap); report('LAPTOP TABLE (start)', mTable);
await lap.screenshot({ path: LOOP + 'v58-ll-fix-table-laptop.png' });

// try to play until it's my turn and play one card (guard/priest/first), to reach mid-table
const handKinds = () => lap.locator('[data-testid="hand-card"]').evaluateAll((els) => els.map((e) => (e.getAttribute('data-card-id') || '').split('-')[0]));
let played = 0; const t0 = Date.now();
while (played < 2 && Date.now() - t0 < 120000) {
  const t = await lap.evaluate(() => document.body.innerText);
  if (t.includes('Lượt của bạn!')) {
    const kinds = await handKinds().catch(() => []);
    if (!kinds.length) { await sleep(800); continue; }
    const idx = kinds.includes('guard') ? kinds.indexOf('guard') : kinds.includes('priest') ? kinds.indexOf('priest') : 0;
    const kind = kinds[idx];
    await lap.locator('[data-testid="hand-card"]:not([disabled])').nth(idx).click({ timeout: 5000 }).catch(() => {});
    await sleep(700);
    if (await lap.locator('[data-testid="chancellor-keep"]').count()) {
      await lap.locator('[data-testid="chancellor-keep-pick"]').first().click({ timeout: 3000 }).catch(() => {});
      await sleep(300);
      await lap.locator('[data-testid="chancellor-keep"]').click({ timeout: 3000 }).catch(() => {});
      await sleep(700);
    }
    if (await lap.locator('[data-testid="pick-target"]').count()) {
      await lap.locator('[data-testid="pick-target"]:not([disabled])').first().click({ timeout: 3000 }).catch(() => {});
      await sleep(400);
      if (kind === 'guard') {
        const g = lap.locator('[data-testid="pick-guess"]');
        if (await g.count()) { await g.first().click({ timeout: 3000 }).catch(() => {}); await sleep(500); }
      }
    }
    const modal = lap.locator('text=Bạn đã nhìn thấy bài!');
    if (await modal.count()) { await lap.getByRole('button', { name: /^OK/ }).first().click({ timeout: 3000 }).catch(() => {}); await sleep(300); }
    played++;
    await sleep(600);
  } else if (/hết vòng|KẾT QUẢ/i.test(t)) break;
  else await sleep(1000);
}
log('  turns played by human:', played);
const mTable2 = await measure(lap); report('LAPTOP TABLE (after play)', mTable2);
await lap.screenshot({ path: LOOP + 'v58-ll-fix-table2-laptop.png' });
const tableTxt2 = await lap.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 300));
log('  table text after play:', JSON.stringify(tableTxt2));
await ctxL.close();

// ---------- PHONE 390x844 ----------
const ctxP = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pho = await ctxP.newPage();
pho.on('pageerror', (e) => log('PAGEERROR phone', e.message));
await pho.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const mPLand = await measure(pho); report('PHONE LANDING', mPLand);
await pho.screenshot({ path: LOOP + 'v58-ll-fix-landing-phone.png' });
const pStrip = await pho.evaluate(() => {
  const names = ['Vệ Binh', 'Linh Mục', 'Nam Tước', 'Hầu Gái', 'Hoàng Tử', 'Quốc Vương', 'Nữ Bá Tước', 'Công Chúa'];
  const txt = document.body.innerText;
  return names.filter((n) => txt.includes(n));
});
log('  card names present on phone landing (strip would show all 10 faces):', JSON.stringify(pStrip));
await pho.locator('input').first().fill('VA');
await pho.getByRole('button', { name: /Tạo Phòng/ }).click();
await pho.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const mPLobby = await measure(pho); report('PHONE LOBBY 1P', mPLobby);
await pho.screenshot({ path: LOOP + 'v58-ll-fix-lobby1-phone.png' });
await ctxP.close();

await browser.close();
srv.close();
log('DONE');
