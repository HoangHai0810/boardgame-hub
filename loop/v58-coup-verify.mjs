// v58 Coup re-verification (worker): phone my-turn fit via inner-container
// bottom (NOT scrollHeight, which floors at viewport), laptop my-turn fit,
// lose-modal single rendering, results standings full names, regression
// spot-checks. Adapts ct-harness/check/verify-coup.mjs driver.
// Serves nothing itself: dist server on 4173 + own aedes broker on 9042.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { Aedes } from 'aedes';
import wsStream from 'websocket-stream';

const EXE = process.env.HOME + '/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:4173/?game=coup&broker=ws://127.0.0.1:9042';
const LOOP = new URL('./', import.meta.url).pathname;
const results = [];
const t = (name, ok, extra = '') => { results.push([name, ok]); console.log(ok ? 'PASS' : 'FAIL', name, extra); };
const shot = (page, f) => page.screenshot({ path: `${LOOP}${f}` }).catch(e => console.log('shot fail', f, e.message));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = (page) => page.evaluate(() => document.body.innerText);

// Fit via the inner content container's bottom (AGENTS.md lesson:
// documentElement.scrollHeight floors at viewport height).
const fitInner = (page) => page.evaluate(() => {
  const vh = window.innerHeight;
  const cands = [...document.querySelectorAll('.max-w-3xl, .max-w-md, .max-w-6xl')]
    .filter(el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.height > 50 && cs.position !== 'fixed' && cs.display !== 'none'; });
  const bottoms = cands.map(el => Math.round(el.getBoundingClientRect().bottom));
  const sh = document.documentElement.scrollHeight;
  return { vh, sh, bottoms, innerBottom: bottoms.length ? Math.max(...bottoms) : null };
});
const coupBtn = (page) => page.evaluate(() => {
  const el = document.querySelector('[data-testid="action-btn"][data-action-kind="coup"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), visible: r.bottom <= window.innerHeight && r.top >= 0 };
});
const actionKinds = (page) => page.locator('[data-testid="action-btn"]').evaluateAll(
  els => els.map(e => e.getAttribute('data-action-kind')));
const treasuryVal = (page) => page.evaluate(() => {
  const m = document.body.innerText.match(/Kho bạc\s*🪙\s*(\d+)/);
  return m ? parseInt(m[1], 10) : null;
});

const aedes = await Aedes.createBroker();
const server = createServer();
wsStream.createServer({ server }, aedes.handle);
await new Promise(r => server.listen(9042, r));

const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const mk = async (w = 390, h = 844) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  return page;
};
const joinRoom = async (hostPage, joinerPage, joinerName) => {
  const code = await hostPage.evaluate(() => { const el = document.querySelector('[data-testid="room-code"]'); const s = el ? el.innerText.replace(/[^A-Z0-9]/g, '') : ''; if (s.length === 5) return s; return [...document.querySelectorAll('span')].filter(x => /^[A-Z0-9]$/.test(x.innerText) && x.className.includes('w-9')).map(x => x.innerText).join(''); });
  const inp = joinerPage.locator('input');
  await inp.nth(0).fill(joinerName); await inp.nth(1).fill(code);
  await joinerPage.getByRole('button', { name: /Vào Phòng/ }).click();
  await joinerPage.waitForFunction((nm) => document.body.innerText.includes('MÃ PHÒNG') && document.body.innerText.includes(nm), joinerName, { timeout: 20000 });
  return code;
};

// ============ PHASE A: 2-player quick phone my-turn fit ============
console.log('--- PHASE A: 2p phone my-turn ---');
const p2a = await mk(390, 844);
const p2b = await mk(390, 844);
await p2a.locator('input').first().fill('Valentino Rossi');
await p2a.getByRole('button', { name: /tạo phòng/i }).click();
await p2a.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await joinRoom(p2a, p2b, 'Vũ Hoàng Long');
await p2a.getByRole('button', { name: /Bắt đầu/ }).click();
await p2a.waitForFunction(() => document.body.innerText.includes('Lượt của'), null, { timeout: 20000 });
await sleep(800);
const turn2 = (await text(p2a)).includes('Lượt của bạn!') ? p2a : ((await text(p2b)).includes('Lượt của bạn!') ? p2b : null);
if (turn2) {
  const f2 = await fitInner(turn2);
  const cb2 = await coupBtn(turn2);
  const kinds2 = await actionKinds(turn2);
  const tr2 = await treasuryVal(turn2);
  const banner2 = await turn2.evaluate(() => { const el = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === 'Lượt của bạn!'); return el ? { cls: el.parentElement?.className?.slice(0, 200) } : null; });
  console.log('2p phone my-turn fit:', JSON.stringify(f2), 'coupBtn:', JSON.stringify(cb2), 'kinds:', JSON.stringify(kinds2), 'treasury:', tr2, 'banner:', JSON.stringify(banner2));
  t('2p phone my-turn fits (inner bottom <= 844)', f2.innerBottom !== null && f2.innerBottom <= 844, `inner=${f2.innerBottom} sh=${f2.sh} vh=${f2.vh}`);
  t('2p phone coup button fully visible', !!cb2 && cb2.visible, JSON.stringify(cb2));
  t('2p 7 action buttons present', kinds2.length === 7, JSON.stringify(kinds2));
  t('2p treasury = 46 (50-4)', tr2 === 46, `treasury=${tr2}`);
  t('2p amber my-turn banner present', (await text(turn2)).includes('Lượt của bạn!'), JSON.stringify(banner2));
  await shot(turn2, 'v58-coup-2p-phone-myturn.png');
} else {
  t('2p turn page found', false, 'neither page shows Lượt của bạn!');
}
await p2a.close().catch(() => {}); await p2b.close().catch(() => {});

// ============ PHASE B: 3-player full session, host laptop + 2 phones ============
// Long names stress the standings truncation ("V..." bug).
console.log('--- PHASE B: 3p full session (host laptop, 2 phones) ---');
const names = ['Valentino Rossi', 'Vũ Hoàng Long', 'Christopher Lee'];
const lap = await mk(1280, 800);
const phB = await mk(390, 844);
const phC = await mk(390, 844);
const pages = [lap, phB, phC];
const viewports = ['laptop 1280x800', 'phone 390x844', 'phone 390x844'];
const [a, b, c] = pages;
await a.locator('input').first().fill(names[0]);
await a.getByRole('button', { name: /tạo phòng/i }).click();
await a.waitForFunction(() => document.body.innerText.includes('MÃ PHÒNG'), null, { timeout: 20000 });
await joinRoom(a, b, names[1]);
await joinRoom(a, c, names[2]);
// 30s turns for a fast session.
await a.locator('[data-testid="pill-turnSeconds"][data-val="30"]').click();
await a.waitForTimeout(600);

const ACTION_CHAR = { tax: 'duke', assassinate: 'assassin', steal: 'captain', exchange: 'ambassador' };
const BLOCK_CHARS = { 'foreign-aid': ['duke'], assassinate: ['contessa'], steal: ['captain', 'ambassador'] };
const seen = { challenge: false, provenChallenge: false, block: false, bluffBlock: false, blockChallenge: false, exchange: false, coup: false, picker: false, lose: false, eliminated: false, respondBar: false };
const flags = { challengedTrueClaim: false, bluffBlocked: false, challengedTrueBlock: false };
let bluffChallenges = 0;
let lastAction = null, lastBlock = null;
let respondShot = false;
let phoneMyTurnMeasured = false, laptopMyTurnMeasured = false, loseChecked = false;
const measureMyTurn = async (pi) => {
  const page = pages[pi];
  const f = await fitInner(page);
  const cb = await coupBtn(page);
  const kinds = await actionKinds(page);
  const tr = await treasuryVal(page);
  const banner = (await text(page)).includes('Lượt của bạn!');
  const layout = await page.evaluate(() => {
    const hand = document.querySelector('[data-testid="hand-card"]');
    const btns = [...document.querySelectorAll('[data-testid="action-btn"]')];
    if (!hand || !btns.length) return null;
    const hr = hand.getBoundingClientRect(), br = btns[0].getBoundingClientRect();
    return { handX: Math.round(hr.x), handRight: Math.round(hr.right), firstBtnX: Math.round(br.x), firstBtnTop: Math.round(br.top) };
  });
  console.log(`MYTURN ${viewports[pi]}:`, JSON.stringify({ fit: f, coupBtn: cb, kinds, treasury: tr, banner, layout }));
  if (pi === 0) {
    laptopMyTurnMeasured = true;
    t('laptop my-turn fits (inner bottom <= 800)', f.innerBottom !== null && f.innerBottom <= 800, `inner=${f.innerBottom} sh=${f.sh}`);
    t('laptop coup button fully visible', !!cb && cb.visible, JSON.stringify(cb));
    t('laptop 7 action buttons present', kinds.length === 7, JSON.stringify(kinds));
    t('laptop layout: hand left, actions right', !!layout && layout.handRight <= layout.firstBtnX, JSON.stringify(layout));
    await shot(page, 'v58-coup-laptop-myturn.png');
  } else {
    phoneMyTurnMeasured = true;
    t('3p phone my-turn fits (inner bottom <= 844)', f.innerBottom !== null && f.innerBottom <= 844, `inner=${f.innerBottom} sh=${f.sh}`);
    t('3p phone coup button fully visible', !!cb && cb.visible, JSON.stringify(cb));
    t('3p phone 7 action buttons present', kinds.length === 7, JSON.stringify(kinds));
    t('3p phone amber my-turn banner present', banner, '');
    await shot(page, 'v58-coup-3p-phone-myturn.png');
  }
  return { f, cb, kinds, tr };
};
const handKinds = async (page) => page.locator('[data-testid="hand-card"]').evaluateAll(
  els => els.map(e => (e.getAttribute('data-card-id') || '').split('-')[0]));
const count = async (page, sel) => page.locator(sel).count();
const findTurnPage = async () => {
  for (let i = 0; i < 3; i++) if ((await text(pages[i])).includes('Lượt của bạn!')) return i;
  return -1;
};
const resolveModals = async () => {
  for (let i = 0; i < 3; i++) {
    const page = pages[i];
    if (await count(page, '[data-testid="elim-spectate"]')) {
      seen.eliminated = true;
      await page.locator('[data-testid="elim-spectate"]').click({ timeout: 3000 }).catch(() => {});
      await sleep(300);
    }
    if (await count(page, '[data-testid="lose-pick"]')) {
      seen.lose = true;
      if (i === 0 && !loseChecked) {
        // Lose-modal duplication check on laptop BEFORE resolving.
        loseChecked = true;
        const dup = await page.evaluate(() => {
          const txt = document.body.innerText;
          const occurrences = txt.split('Bạn mất 1 ảnh hưởng!').length - 1;
          const leafEls = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.textContent.includes('Bạn mất 1 ảnh hưởng!')).length;
          const hintOcc = txt.split('Chọn 1 lá để lật ngửa').length - 1;
          return { occurrences, leafEls, hintOcc };
        });
        console.log('LOSE MODAL laptop count:', JSON.stringify(dup));
        t('lose modal title appears EXACTLY ONCE (laptop)', dup.occurrences === 1 && dup.leafEls === 1, JSON.stringify(dup));
        t('lose modal hint appears exactly once (laptop)', dup.hintOcc === 1, JSON.stringify(dup));
        await shot(page, 'v58-coup-lose-modal-laptop.png');
      }
      if (i !== 0 && !loseChecked) { await shot(page, 'v58-coup-lose-modal-phone.png'); }
      await page.locator('[data-testid="lose-pick"]').first().click({ timeout: 3000 }).catch(() => {});
      await sleep(200);
      await page.locator('[data-testid="lose-confirm"]').click({ timeout: 3000 }).catch(() => {});
      await sleep(400);
    }
    if (await count(page, '[data-testid="exchange-pick"]')) {
      seen.exchange = true;
      const m = (await text(page)).match(/Giữ (\d) lá/);
      const keepN = m ? parseInt(m[1], 10) : 1;
      const picks = page.locator('[data-testid="exchange-pick"]');
      for (let k = 0; k < keepN; k++) await picks.nth(k).click({ timeout: 3000 }).catch(() => {});
      await sleep(200);
      await page.locator('[data-testid="exchange-confirm"]').click({ timeout: 3000 }).catch(() => {});
      await sleep(400);
    }
  }
};
const handleResponses = async () => {
  let acted = false;
  for (let i = 0; i < 3; i++) {
    const page = pages[i];
    if (!(await count(page, '[data-testid="respond-bar"]'))) continue;
    seen.respondBar = true;
    if (!respondShot) { respondShot = true; await shot(page, 'v58-coup-respond.png'); }
    const bar = page.locator('[data-testid="respond-bar"]');
    const myHand = await handKinds(page);
    if (await count(page, '[data-testid="respond-block-challenge"]')) {
      if (!lastBlock) { await bar.locator('[data-testid="respond-pass"]').click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(300); continue; }
      const blockerHand = await handKinds(pages[lastBlock.blockerIdx]);
      const blockerHasIt = blockerHand.includes(lastBlock.char);
      if (!blockerHasIt) { seen.blockChallenge = true; await bar.locator('[data-testid="respond-block-challenge"]').click({ timeout: 3000 }).catch(() => {}); }
      else if (!flags.challengedTrueBlock && myHand.length === 2) { flags.challengedTrueBlock = true; seen.blockChallenge = true; await bar.locator('[data-testid="respond-block-challenge"]').click({ timeout: 3000 }).catch(() => {}); }
      else { await bar.locator('[data-testid="respond-pass"]').click({ timeout: 3000 }).catch(() => {}); }
      acted = true; await sleep(400); continue;
    }
    if (!lastAction) { await bar.locator('[data-testid="respond-pass"]').click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(300); continue; }
    const claimed = ACTION_CHAR[lastAction.kind];
    const actorHand = await handKinds(pages[lastAction.actorIdx]);
    const actorHasIt = claimed ? actorHand.includes(claimed) : false;
    if (await count(page, '[data-testid="respond-challenge"]')) {
      if (claimed && !actorHasIt && bluffChallenges % 4 === 0) { bluffChallenges++; seen.challenge = true; await bar.locator('[data-testid="respond-challenge"]').click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(500); continue; }
      if (claimed && !actorHasIt) bluffChallenges++;
      if (claimed && actorHasIt && !flags.challengedTrueClaim && myHand.length === 2) { flags.challengedTrueClaim = true; seen.challenge = true; seen.provenChallenge = true; await bar.locator('[data-testid="respond-challenge"]').click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(500); continue; }
    }
    const blockBtns = bar.locator('[data-testid="respond-block"]');
    if (await blockBtns.count()) {
      const chars = await blockBtns.evaluateAll(els => els.map(e => e.getAttribute('data-block-char')));
      const held = chars.find(ch => myHand.includes(ch));
      const target = lastAction.targetIdx === i;
      const isForeignAid = lastAction.kind === 'foreign-aid';
      if (held && (target || isForeignAid)) { seen.block = true; lastBlock = { blockerIdx: i, char: held }; await bar.locator(`[data-testid="respond-block"][data-block-char="${held}"]`).click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(500); continue; }
      if (!flags.bluffBlocked && (target || isForeignAid) && myHand.length === 2) { flags.bluffBlocked = true; seen.block = true; seen.bluffBlock = true; const ch = chars[0]; lastBlock = { blockerIdx: i, char: ch }; await bar.locator(`[data-testid="respond-block"][data-block-char="${ch}"]`).click({ timeout: 3000 }).catch(() => {}); acted = true; await sleep(500); continue; }
    }
    await bar.locator('[data-testid="respond-pass"]').click({ timeout: 3000 }).catch(() => {});
    acted = true; await sleep(300);
  }
  return acted;
};
let turnCounter = 0;
const pickRichestTarget = async (page) => {
  const infos = await page.locator('[data-testid="pick-target"]:not([disabled])').evaluateAll(els => els.map(e => {
    const txt = e.textContent || ''; const m = txt.match(/🪙 (\d+)/);
    return { coins: m ? parseInt(m[1], 10) : 0, name: txt.trim().slice(0, 40) };
  }));
  if (!infos.length) return -1;
  infos.sort((x, y) => y.coins - x.coins);
  return names.findIndex(n => infos[0].name.includes(n));
};
const declareTargeted = async (pi, kind) => {
  const page = pages[pi];
  const btn = page.locator(`[data-testid="action-btn"][data-action-kind="${kind}"]:not([disabled])`);
  if (!(await btn.count())) return false;
  lastAction = { kind, actorIdx: pi, targetIdx: -1 };
  await btn.click({ timeout: 5000 }).catch(() => {});
  await sleep(700);
  if (await page.locator('[data-testid="pick-target"]').count()) {
    seen.picker = true;
    const targetIdx = await pickRichestTarget(page);
    const targets = page.locator('[data-testid="pick-target"]:not([disabled])');
    if (targetIdx >= 0) await targets.nth(targetIdx).click({ timeout: 3000 }).catch(() => {});
    else await targets.first().click({ timeout: 3000 }).catch(() => {});
    await sleep(300);
    if (targetIdx >= 0) lastAction.targetIdx = targetIdx;
    await page.locator('[data-testid="pick-confirm"]').click({ timeout: 3000 }).catch(() => {});
    await sleep(700);
  }
  return true;
};
const declareSimple = async (pi, kind) => {
  const page = pages[pi];
  const btn = page.locator(`[data-testid="action-btn"][data-action-kind="${kind}"]:not([disabled])`);
  if (!(await btn.count())) return false;
  lastAction = { kind, actorIdx: pi, targetIdx: -1 };
  await btn.click({ timeout: 5000 }).catch(() => {});
  await sleep(700);
  return true;
};
const playOneTurn = async (pi) => {
  const page = pages[pi];
  const kinds = await handKinds(page);
  if (!kinds.length) return false;
  turnCounter++;
  if (await page.locator('[data-testid="action-btn"][data-action-kind="coup"]:not([disabled])').count()) { seen.coup = true; return declareTargeted(pi, 'coup'); }
  const slot = turnCounter % 3;
  if (turnCounter % 6 === 5) return (await declareSimple(pi, 'foreign-aid')) || declareSimple(pi, 'tax');
  if (slot === 0) return declareSimple(pi, 'tax');
  if (slot === 1) { if (kinds.includes('ambassador') && (await declareSimple(pi, 'exchange'))) return true; return declareSimple(pi, 'tax'); }
  const coins = Number(await page.evaluate(() => { const m = document.body.innerText.match(/Bài của bạn · 2 lá\s*🪙\s*(\d+)/); return m ? m[1] : 0; }));
  if (coins >= 5) return declareSimple(pi, 'tax');
  return (await declareTargeted(pi, 'steal')) || declareSimple(pi, 'tax');
};

await a.getByRole('button', { name: /Bắt đầu/ }).click();
await a.waitForFunction(() => document.body.innerText.includes('Lượt của'), null, { timeout: 20000 });
t('game starts, turn banner shows', true);
const turnIdx0 = await findTurnPage();
t('turn player holds 2 cards', turnIdx0 >= 0 && (await handKinds(pages[turnIdx0])).length === 2, `turn=${names[turnIdx0]}`);
const trStart = await treasuryVal(a);
t('3p treasury at start = 44 (50-6)', trStart === 44, `treasury=${trStart}`);
// Measure the opening my-turn state immediately.
if (turnIdx0 >= 0) await measureMyTurn(turnIdx0);

let sessionDone = false;
for (let step = 0; step < 400 && !sessionDone; step++) {
  const txtA = await text(a);
  if (txtA.includes('KẾT THÚC VÁN')) { sessionDone = true; break; }
  await resolveModals();
  const acted = await handleResponses();
  if (acted) { await sleep(300); continue; }
  const ti = await findTurnPage();
  if (ti < 0) { await sleep(700); continue; }
  if (ti === 0 && !laptopMyTurnMeasured) await measureMyTurn(0);
  if (ti !== 0 && !phoneMyTurnMeasured) await measureMyTurn(ti);
  await playOneTurn(ti);
  await sleep(400);
}
t('session reaches results (KẾT THÚC VÁN)', sessionDone, `steps used`);
t('lose-influence modal observed', seen.lose, JSON.stringify(seen));
t('coup observed', seen.coup, JSON.stringify(seen));
if (!loseChecked) t('lose modal duplication check ran on laptop', false, 'no lose modal appeared on laptop page during session');
if (!phoneMyTurnMeasured) t('phone my-turn measured', false, 'turn never landed on a phone page');
if (!laptopMyTurnMeasured) t('laptop my-turn measured', false, 'turn never landed on laptop page');

if (sessionDone) {
  for (let i = 0; i < 3; i++) {
    const page = pages[i];
    const f = await fitInner(page);
    const txt = await text(page);
    const namesOk = names.map(n => ({ name: n, present: txt.includes(n) }));
    const trunc = await page.evaluate(() => {
      // Any name span whose content overflows its box (scrollWidth > clientWidth)
      // or that renders an ellipsis character while a full name exists.
      const bad = [];
      document.querySelectorAll('span').forEach(el => {
        if (el.scrollWidth > el.clientWidth + 1 && el.textContent.trim().length > 3) bad.push(el.textContent.trim().slice(0, 40));
      });
      return bad;
    });
    console.log(`RESULTS ${viewports[i]}:`, JSON.stringify({ fit: f, namesOk, overflowSpans: trunc }));
    t(`results fits one screen (${viewports[i]})`, f.innerBottom !== null && f.innerBottom <= (i === 0 ? 800 : 844), `inner=${f.innerBottom} sh=${f.sh}`);
    t(`results shows every full name (${viewports[i]})`, namesOk.every(x => x.present), JSON.stringify(namesOk));
    t(`results no truncated/ellipsized name spans (${viewports[i]})`, trunc.length === 0, JSON.stringify(trunc));
    await shot(page, i === 0 ? 'v58-coup-results-laptop.png' : `v58-coup-results-phone-${i}.png`);
  }
}

await browser.close();
server.close();
const fails = results.filter(r => !r[1]).length;
console.log(`\n== ${results.length - fails}/${results.length} v58 coup checks, exit ${fails ? 'FAIL' : 'PASS'}`);
process.exit(fails ? 1 : 0);
