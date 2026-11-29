import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/ct-harness/package.json');
const { chromium } = require('playwright-core');
const { createServer } = require('node:http');
const { Aedes } = require('aedes');
const wsStream = require('websocket-stream');
const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const aedes = await Aedes.createBroker();
const srv = createServer();
wsStream.createServer({ server: srv }, aedes.handle);
await new Promise((r) => srv.listen(9043, r));
const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const q = await ctx.newPage();
await q.goto('http://127.0.0.1:4173/?game=love-letter&broker=ws://127.0.0.1:9043', { waitUntil: 'domcontentloaded' });
await new Promise((r) => setTimeout(r, 1500));
await q.locator('input').first().fill('VA');
await q.getByRole('button', { name: /Tạo phòng mới/i }).click();
await q.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await new Promise((r) => setTimeout(r, 1000));
console.log(JSON.stringify(await q.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('button')) {
    const t = (el.textContent || '').trim();
    if (t === 'VI' || t === 'EN') {
      const r = el.getBoundingClientRect();
      out.push({ txt: t, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), w: Math.round(r.width), fullyVisible: r.right <= window.innerWidth && r.left >= 0 });
    }
  }
  return { vw: window.innerWidth, scrollW: document.documentElement.scrollWidth, btns: out };
}), null, 2));
await browser.close(); srv.close();
