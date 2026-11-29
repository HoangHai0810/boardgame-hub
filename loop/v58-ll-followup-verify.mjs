// v58 Love Letter lobby follow-up fix FINAL verification.
// Laptop 1280x800 lobby 1P / 3P / 6P + phone 390x844 sanity. Own aedes broker 9043.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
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

// Detailed lobby probe: scroll, inner container, right-column column sample,
// players-panel rect, strip rect, fan (rotated card backs) detection.
const probe = (page) => page.evaluate(() => {
  const vh = window.innerHeight, vw = window.innerWidth;
  const de = document.documentElement;
  const inner = document.querySelector('.max-w-3xl');
  const innerR = inner ? inner.getBoundingClientRect() : null;

  // Right column: sample elementFromPoint at x = vw*0.78 (right col center) every 10px
  const colX = Math.round(vw * 0.78);
  const col = [];
  for (let y = 60; y < vh; y += 10) {
    const el = document.elementFromPoint(colX, y);
    if (!el) { col.push({ y, tag: 'NONE' }); continue; }
    const cs = getComputedStyle(el);
    col.push({ y, tag: el.tagName, cls: String(el.className && el.className.baseVal === undefined ? el.className : '').slice(0, 90), bg: cs.backgroundColor, txt: (el.textContent || '').trim().slice(0, 28) });
  }
  // Left column sample too (x = vw*0.25) for strip detection
  const colLX = Math.round(vw * 0.25);
  const colL = [];
  for (let y = 60; y < vh; y += 10) {
    const el = document.elementFromPoint(colLX, y);
    if (!el) { colL.push({ y, tag: 'NONE' }); continue; }
    const cs = getComputedStyle(el);
    colL.push({ y, tag: el.tagName, cls: String(el.className && el.className.baseVal === undefined ? el.className : '').slice(0, 90), bg: cs.backgroundColor, txt: (el.textContent || '').trim().slice(0, 28) });
  }

  // Players panel: bordered dark-plum panel in right half containing player rows.
  // Heuristic: divs with bg rgb(61,18,48) or border, right half, containing 'VA' or 'Bot'
  const panels = [];
  for (const el of document.querySelectorAll('div,section,aside')) {
    const r = el.getBoundingClientRect();
    if (r.left < vw * 0.5 || r.width < 150 || r.height < 80) continue;
    const bg = getComputedStyle(el).backgroundColor;
    const txt = (el.textContent || '');
    if ((bg === 'rgb(61, 18, 48)' || /Người chơi|Bot|VA/.test(txt)) && r.top < vh) {
      panels.push({ tag: el.tagName, cls: String(el.className).slice(0, 110), bg, top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), txt: txt.trim().slice(0, 60) });
    }
  }
  // Strip: bottom card strip — imgs near bottom spanning width, or element containing card names at bottom
  const imgs = [...document.querySelectorAll('img')].map((im) => {
    const r = im.getBoundingClientRect();
    return { src: (im.src || '').split('/').pop().slice(0, 40), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
  }).filter((i) => i.bottom > vh - 200 && i.bottom <= vh + 50);
  // Fan: rotated elements (class contains rotate) inside right half, lower area
  const rotated = [...document.querySelectorAll('*')].filter((el) => {
    const c = String(el.className && el.className.baseVal === undefined ? el.className : '');
    if (!/rotate-/.test(c)) return false;
    const r = el.getBoundingClientRect();
    return r.left > vw * 0.5 && r.top > vh * 0.4 && r.width > 0 && r.height > 0;
  }).map((el) => {
    const r = el.getBoundingClientRect();
    return { tag: el.tagName, cls: String(el.className).slice(0, 100), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), txt: (el.textContent || '').trim().slice(0, 20) };
  });
  // Deepest visible element overall
  let deepest = null;
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom <= 0) continue;
    if (!deepest || r.bottom > deepest.bottom) deepest = { tag: el.tagName, cls: String(el.className && el.className.baseVal === undefined ? el.className : '').slice(0, 100), bottom: Math.round(r.bottom), txt: (el.textContent || '').trim().slice(0, 30) };
  }
  // Player rows count
  const bodyTxt = document.body.innerText;
  const playerRows = (bodyTxt.match(/Bot/g) || []).length;
  return {
    vw, vh, scrollH: de.scrollHeight, bodyScrollH: document.body.scrollHeight,
    scrollW: de.scrollWidth, overflowY: de.scrollHeight - vh, overflowX: de.scrollWidth - vw,
    innerBottom: innerR ? Math.round(innerR.bottom) : null,
    innerTop: innerR ? Math.round(innerR.top) : null,
    col, colL, panels: panels.slice(0, 12), imgs, rotated: rotated.slice(0, 20),
    deepest, playerRows, bodyLen: bodyTxt.length,
  };
});

const summarize = (label, m) => {
  log(`== ${label} ==`);
  log(`  viewport ${m.vw}x${m.vh} scrollH=${m.scrollH} overflowY=${m.overflowY} overflowX=${m.overflowX} innerBottom=${m.innerBottom}`);
  log(`  deepest overall: bottom=${m.deepest?.bottom} <${m.deepest?.tag} "${m.deepest?.cls}" txt="${m.deepest?.txt}">`);
  log(`  right-col panels (bg dark-plum / player text, right half):`);
  for (const p of m.panels) log(`    top=${p.top} bottom=${p.bottom} h=${p.h} bg=${p.bg} cls="${p.cls}" txt="${p.txt}"`);
  log(`  bottom imgs (bottom in [vh-200, vh+50]):`);
  for (const i of m.imgs) log(`    src=${i.src} top=${i.top} bottom=${i.bottom} left=${i.left} ${i.w}x${i.h}`);
  log(`  rotated els in right half lower area (fan candidates): ${m.rotated.length}`);
  for (const r of m.rotated) log(`    <${r.tag} cls="${r.cls}" top=${r.top} bottom=${r.bottom} left=${r.left} txt="${r.txt}">`);
  // Right-column background profile: compress consecutive same-bg rows
  const prof = [];
  for (const s of m.col) {
    const key = s.bg + '|' + s.tag;
    if (prof.length && prof[prof.length - 1].key === key) prof[prof.length - 1].to = s.y;
    else prof.push({ key, from: s.y, to: s.y, tag: s.tag, bg: s.bg, txt: s.txt });
  }
  log(`  right-col (x=${Math.round(m.vw * 0.78)}) bg profile:`);
  for (const p of prof) log(`    y ${p.from}-${p.to} ${p.tag} bg=${p.bg} txt="${p.txt}"`);
  const profL = [];
  for (const s of m.colL) {
    const key = s.bg + '|' + s.tag;
    if (profL.length && profL[profL.length - 1].key === key) profL[profL.length - 1].to = s.y;
    else profL.push({ key, from: s.y, to: s.y, tag: s.tag, bg: s.bg, txt: s.txt });
  }
  log(`  left-col (x=${Math.round(m.vw * 0.25)}) bg profile:`);
  for (const p of profL) log(`    y ${p.from}-${p.to} ${p.tag} bg=${p.bg} txt="${p.txt}"`);
};

// ---------- LAPTOP 1280x800 ----------
const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const lap = await ctxL.newPage();
lap.on('pageerror', (e) => log('PAGEERROR laptop', e.message));
await lap.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await lap.locator('input').first().fill('VA');
await lap.getByRole('button', { name: /Tạo phòng mới/i }).click();
await lap.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const m1 = await probe(lap); summarize('LAPTOP LOBBY 1P', m1);
await lap.screenshot({ path: LOOP + 'v58-ll-followup-lobby1-laptop.png' });

// add 2 bots -> 3P
for (let i = 0; i < 2; i++) {
  await lap.getByRole('button', { name: 'Thêm bot' }).click({ timeout: 5000 }).catch((e) => log('  add bot failed', e.message));
  await sleep(1200);
}
await sleep(600);
const m3 = await probe(lap); summarize('LAPTOP LOBBY 3P', m3);
await lap.screenshot({ path: LOOP + 'v58-ll-followup-lobby3-laptop.png' });

// add 3 more bots -> 6P
for (let i = 0; i < 3; i++) {
  await lap.getByRole('button', { name: 'Thêm bot' }).click({ timeout: 5000 }).catch((e) => log('  add bot 6p failed', e.message));
  await sleep(1200);
}
await sleep(600);
const m6 = await probe(lap); summarize('LAPTOP LOBBY 6P', m6);
await lap.screenshot({ path: LOOP + 'v58-ll-followup-lobby6-laptop.png' });
await ctxL.close();

// ---------- PHONE 390x844 ----------
const ctxP = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pho = await ctxP.newPage();
pho.on('pageerror', (e) => log('PAGEERROR phone', e.message));
await pho.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await pho.locator('input').first().fill('VA');
await pho.getByRole('button', { name: /Tạo phòng mới/i }).click();
await pho.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await sleep(1200);
const mP = await probe(pho); summarize('PHONE LOBBY 1P', mP);
await pho.screenshot({ path: LOOP + 'v58-ll-followup-lobby1-phone.png' });
await ctxP.close();

await browser.close();
srv.close();
log('DONE-FOLLOWUP');
