// Confirm the exact 1px overflow source in Love Letter 1P laptop lobby.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
import { createServer } from 'node:http';
import { Aedes } from 'aedes';
import wsStream from 'websocket-stream';
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4173/?game=love-letter&broker=ws://127.0.0.1:9043';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const aedes = await Aedes.createBroker();
const srv = createServer();
wsStream.createServer({ server: srv }, aedes.handle);
await new Promise((r) => srv.listen(9043, r));
const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
await p.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await p.locator('input').first().fill('VA');
await p.getByRole('button', { name: /Tạo phòng mới/i }).click();
await p.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const res = await p.evaluate(() => {
  const vh = window.innerHeight;
  const de = document.documentElement;
  const over = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.bottom > vh) {
      over.push({ tag: el.tagName, cls: String(el.className && el.className.baseVal === undefined ? el.className : '').slice(0, 130), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), txt: (el.textContent || '').trim().slice(0, 25) });
    }
  }
  over.sort((a, b) => b.bottom - a.bottom);
  // strip container rect + scrollbar presence
  const stripImgs = [...document.querySelectorAll('img')].map((im) => Math.round(im.getBoundingClientRect().bottom));
  return {
    scrollH: de.scrollHeight, clientH: de.clientHeight, innerW: window.innerWidth, clientW: de.clientWidth,
    scrollableY: de.scrollHeight - de.clientHeight,
    over800: over.slice(0, 15), overCount: over.length,
    maxImgBottom: Math.max(...stripImgs.filter((b) => b > 600)),
  };
});
console.log(JSON.stringify(res, null, 2));
// can the page actually scroll that 1px?
await p.evaluate(() => window.scrollTo(0, 1));
await sleep(300);
console.log('scrollY after scrollTo(0,1):', await p.evaluate(() => window.scrollY));
await p.screenshot({ path: '/home/hatch/workspace/cheese-thief-game/loop/v58-ll-followup-lobby1-scrolled1px.png' });
await browser.close(); srv.close();
console.log('PROBE-DONE');
