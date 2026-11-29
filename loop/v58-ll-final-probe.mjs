// v58 Love Letter final quick probe: verify 1px overflow fix (translate-y-2 -> translate-y-1).
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/ct-harness/package.json');
const { chromium } = require('playwright-core');
import { createServer } from 'node:http';
import { Aedes } from 'aedes';
import wsStream from 'websocket-stream';
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4173/?game=love-letter&broker=ws://127.0.0.1:9043';
const OUT = '/home/hatch/workspace/cheese-thief-game/loop/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const aedes = await Aedes.createBroker();
const srv = createServer();
wsStream.createServer({ server: srv }, aedes.handle);
await new Promise((r) => srv.listen(9043, r));
const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });

async function measure(p, label) {
  const m = await p.evaluate(() => {
    const vh = window.innerHeight;
    const de = document.documentElement;
    const els = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      els.push({ tag: el.tagName, cls: String(el.className && el.className.baseVal === undefined ? el.className : '').slice(0, 110), top: Math.round(r.top), bottom: Math.round(r.bottom), txt: (el.textContent || '').trim().slice(0, 30) });
    }
    els.sort((a, b) => b.bottom - a.bottom);
    const imgs = [...document.querySelectorAll('img')].map((im) => ({ src: (im.getAttribute('src') || '').split('/').pop(), top: Math.round(im.getBoundingClientRect().top), bottom: Math.round(im.getBoundingClientRect().bottom) }));
    return {
      scrollH: de.scrollHeight, clientH: de.clientHeight, innerH: vh, innerW: window.innerWidth,
      overflowY: de.scrollHeight - de.clientHeight, overflowX: de.scrollWidth - de.clientWidth,
      deepest: els.slice(0, 6), overVh: els.filter((e) => e.bottom > vh).slice(0, 8),
      imgs: imgs.filter((i) => i.bottom > vh - 250),
    };
  });
  log(`--- ${label} ---`);
  log(`scrollH=${m.scrollH} clientH=${m.clientH} innerH=${m.innerH} overflowY=${m.overflowY} overflowX=${m.overflowX}`);
  log('deepest:', JSON.stringify(m.deepest));
  log('over-viewport:', JSON.stringify(m.overVh));
  log('bottom imgs:', JSON.stringify(m.imgs));
  return m;
}

// ---------- 1. Laptop landing ----------
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1800);
const landing = await measure(p, 'LANDING laptop 1280x800');
const strip = await p.evaluate(() => {
  const imgs = [...document.querySelectorAll('img')].map((im) => (im.getAttribute('src') || '').split('/').pop());
  const badges = [...document.querySelectorAll('span')].filter((s) => /translate-y/.test(String(s.className)) && /^\d$/.test((s.textContent || '').trim())).map((s) => ({ txt: s.textContent.trim(), cls: String(s.className).slice(0, 80), bottom: Math.round(s.getBoundingClientRect().bottom) }));
  return { imgs, badges };
});
log('landing strip imgs:', JSON.stringify(strip.imgs));
log('landing end-card badges:', JSON.stringify(strip.badges));
await p.screenshot({ path: OUT + 'v58-ll-final-landing-laptop.png' });

// ---------- 2. Lobby 1P ----------
await p.locator('input').first().fill('VA');
await p.getByRole('button', { name: /Tạo phòng mới/i }).click();
await p.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const lobby1 = await measure(p, 'LOBBY 1P laptop 1280x800');
const panel = await p.evaluate(() => {
  const els = [...document.querySelectorAll('body *')].filter((el) => (el.textContent || '').includes('Người chơi') && (el.textContent || '').includes('cần ít nhất 2'));
  const panelEl = els.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0];
  const r = panelEl ? panelEl.getBoundingClientRect() : null;
  // card-back fan: look for rotated card-back imgs/spans near panel foot
  const fan = [...document.querySelectorAll('img,span,div')].filter((el) => /rotate/.test(String(el.className)) && el.getBoundingClientRect().top > 600).map((el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 90), top: Math.round(el.getBoundingClientRect().top), bottom: Math.round(el.getBoundingClientRect().bottom) }));
  return { panelBottom: r ? Math.round(r.bottom) : null, panelTop: r ? Math.round(r.top) : null, fan: fan.slice(0, 10) };
});
log('players panel:', JSON.stringify(panel));
await p.screenshot({ path: OUT + 'v58-ll-final-lobby1-laptop.png' });

// ---------- 3. Lobby 3P (add 2 bots) ----------
const addBot = p.getByRole('button', { name: /Thêm bot/i });
if (await addBot.count()) {
  await addBot.first().click(); await sleep(900);
  await addBot.first().click(); await sleep(1200);
  log('bot clicks done; player count text:', await p.evaluate(() => (document.body.innerText.match(/Người chơi \d\/\d/) || ['?'])[0]));
} else { log('WARN: no Add bot button found'); }
const lobby3 = await measure(p, 'LOBBY 3P laptop 1280x800');
await p.screenshot({ path: OUT + 'v58-ll-final-lobby3-laptop.png' });
await p.close();

// ---------- 4. Phone 390x844 ----------
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const q = await ctx2.newPage();
await q.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1800);
const phoneLanding = await measure(q, 'LANDING phone 390x844');
const phoneStrip = await q.evaluate(() => [...document.querySelectorAll('img')].map((im) => (im.getAttribute('src') || '').split('/').pop()));
log('phone landing imgs:', JSON.stringify(phoneStrip));
await q.screenshot({ path: OUT + 'v58-ll-final-landing-phone.png' });
await q.locator('input').first().fill('VA');
await q.getByRole('button', { name: /Tạo phòng mới/i }).click();
await q.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const phoneLobby = await measure(q, 'LOBBY 1P phone 390x844');
await q.screenshot({ path: OUT + 'v58-ll-final-lobby1-phone.png' });

await browser.close(); srv.close();
log('PROBE-DONE');
