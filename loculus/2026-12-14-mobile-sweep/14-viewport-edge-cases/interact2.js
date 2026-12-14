// Corrections to interact.js: header accession input is hidden at 390px, so keyboard tests use the search panel;
// search-panel swipe targets the .offCanvasTransform panel; mouse control drags right (scrollLeft starts at 0).
const { open, state, BASE, IPHONE_UA, devices } = require('./lib.js');
const fs = require('fs');
const OUT = '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/data/interact2.jsonl';
const SHOTS = '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/shots';
const log = (o) => { fs.appendFileSync(OUT, JSON.stringify(o) + '\n'); console.log(JSON.stringify(o).slice(0, 400)); };
const SPEC = { w: 390, h: 844, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function touchDrag(cdp, from, to, steps = 12, holdMs = 0) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  if (holdMs) await sleep(holdMs);
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps, id: 1 }] });
    await sleep(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(400);
}

async function touchAndMouse() {
  const { browser, ctx, page } = await open(SPEC);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
  await page.waitForSelector('tbody tr', { timeout: 25000 }).catch(() => {});
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.overflow-x-scroll').getBoundingClientRect().top + scrollY - 200));
  await sleep(400);
  const h = await page.evaluate(() => { const c = [...document.querySelectorAll('div.bg-gray-400')].find(d => d.style.position === 'absolute' && d.getClientRects().length); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const sl = () => page.evaluate(() => Math.round(document.querySelector('.overflow-x-scroll').scrollLeft));
  // Start from the right end so a rightward drag is possible for the mouse control as well.
  await page.evaluate(() => { document.querySelector('.overflow-x-scroll').scrollLeft = 400; });
  await sleep(300);
  const hh = await page.evaluate(() => { const c = [...document.querySelectorAll('div.bg-gray-400')].find(d => d.style.position === 'absolute' && d.getClientRects().length); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const s0 = await sl();
  await touchDrag(cdp, hh, { x: hh.x - 120, y: hh.y });
  const s1 = await sl();
  log({ section: 'touch2', case: 'scrollbar-handle touch drag left 120px (scrollLeft starts 400)', before: s0, after: s1, handle: h });
  await page.mouse.move(hh.x, hh.y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(hh.x - 10 * i, hh.y);
  await page.mouse.up(); await sleep(300);
  const s2 = await sl();
  log({ section: 'touch2', case: 'scrollbar-handle mouse drag left 120px (control, same start)', before: s1, after: s2 });
  // Table body swipe, for comparison.
  const rowY = await page.evaluate(() => { const r = document.querySelector('tbody tr').getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
  await page.evaluate(() => { document.querySelector('.overflow-x-scroll').scrollLeft = 400; });
  await sleep(200);
  const b0 = await sl();
  await touchDrag(cdp, { x: 320, y: rowY }, { x: 120, y: rowY });
  log({ section: 'touch2', case: 'table-body swipe left 200px (control)', before: b0, after: await sl() });
  // Search panel swipe, using the off-canvas panel itself.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByText('Modify search query').first().tap();
  await sleep(600);
  const pan = await page.evaluate(() => {
    const p = document.querySelector('.offCanvasTransform');
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, sh: p.scrollHeight, ch: p.clientHeight, st: p.scrollTop, overflowY: getComputedStyle(p).overflowY, pos: getComputedStyle(p).position };
  });
  log({ section: 'touch2', case: 'search-panel state', pan });
  if (pan) {
    const x = (pan.left + pan.right) / 2;
    await touchDrag(cdp, { x, y: pan.bottom - 200 }, { x, y: pan.bottom - 500 });
    const st1 = await page.evaluate(() => document.querySelector('.offCanvasTransform').scrollTop);
    log({ section: 'touch2', case: 'search-panel touch swipe up 300px', scrollTopBefore: pan.st, scrollTopAfter: st1 });
  }
  await browser.close();
}

// Virtual keyboard: shrink the layout viewport to 422px (about half) with a text field focused.
async function keyboard() {
  const { browser, page } = await open(SPEC);
  await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
  const hdr = page.locator('form[nav-accession-search-form] input').first();
  log({ section: 'keyboard2', case: 'header accession input visible at 390x844', visible: await hdr.isVisible() });
  await page.getByText('Modify search query').first().tap();
  await sleep(600);
  // Tag the first textarea/input inside the off-canvas panel for targeting.
  await page.evaluate(() => {
    const p = document.querySelector('.offCanvasTransform');
    const inp = p.querySelector('textarea, input[type=text], input:not([type])');
    inp.setAttribute('data-t14', '1');
  });
  const field = page.locator('.offCanvasTransform [data-t14="1"]');
  await field.scrollIntoViewIfNeeded();
  await field.tap();
  await sleep(200);
  const before = await field.boundingBox();
  await page.setViewportSize({ width: 390, height: 422 });
  await sleep(500);
  const after = await page.evaluate(() => {
    const i = document.querySelector('[data-t14="1"]'); const r = i.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, Math.min(Math.max(cy, 0), innerHeight - 1));
    const p = document.querySelector('.offCanvasTransform').getBoundingClientRect();
    return { focused: document.activeElement === i, top: Math.round(r.top), bottom: Math.round(r.bottom), innerH: innerHeight,
      inView: r.bottom <= innerHeight && r.top >= 0, hitIsField: !!hit && (hit === i || i.contains(hit)), hitTag: hit && (hit.tagName + '.' + String(hit.className).slice(0, 40)),
      panelBottom: Math.round(p.bottom), scrollTop: document.querySelector('.offCanvasTransform').scrollTop };
  });
  log({ section: 'keyboard2', case: 'panel field focused, viewport 844->422 (Chromium layout-viewport resize)', boxBefore: before && { top: Math.round(before.y), bottom: Math.round(before.y + before.height) }, ...after });
  await page.screenshot({ path: `${SHOTS}/keyboard-panel-field-422h.png` });
  // Second case: field lower in the panel (the Identifier box, further down).
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(300);
  await page.evaluate(() => { document.querySelector('[data-t14="1"]').removeAttribute('data-t14'); const p = document.querySelector('.offCanvasTransform'); const lab = [...p.querySelectorAll('span,label,div')].find(e => e.children.length === 0 && /^Identifier/.test(e.textContent.trim())); let inp = null; for (let a = lab; a && !inp; a = a.parentElement) inp = a.querySelector('input'); inp.setAttribute('data-t14', '1'); });
  const f2 = page.locator('[data-t14="1"]');
  await f2.scrollIntoViewIfNeeded(); await f2.tap(); await sleep(200);
  const b2 = await f2.boundingBox();
  await page.setViewportSize({ width: 390, height: 422 }); await sleep(500);
  const a2 = await page.evaluate(() => { const i = document.querySelector('[data-t14="1"]'); const r = i.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1)); return { focused: document.activeElement === i, top: Math.round(r.top), bottom: Math.round(r.bottom), innerH: innerHeight, inView: r.bottom <= innerHeight && r.top >= 0, hitIsField: !!hit && (hit === i || i.contains(hit)), hitTag: hit && (hit.tagName + '.' + String(hit.className).slice(0, 40)) }; });
  log({ section: 'keyboard2', case: 'Identifier field (lower in panel), viewport 844->422', boxBefore: b2 && { top: Math.round(b2.y), bottom: Math.round(b2.y + b2.height) }, ...a2 });
  await page.screenshot({ path: `${SHOTS}/keyboard-identifier-422h.png` });
  await browser.close();
}

// Desktop window vs row click: detect preview dialog and new tab separately.
async function desktopRow() {
  for (const w of [600, 1280]) {
    const { browser, page } = await open({ w, h: 900, mobile: false, touch: false, dsf: 1, screenW: 1920 });
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    await page.waitForSelector('tbody tr', { timeout: 25000 }).catch(() => {});
    const d0 = await page.locator('[role="dialog"]').count();
    const popupP = page.waitForEvent('popup', { timeout: 3000 }).then(() => true).catch(() => false);
    await page.locator('tbody tr td').nth(4).click();
    const popup = await popupP;
    await sleep(800);
    const d1 = await page.locator('[role="dialog"]').count();
    log({ section: 'desktop-row2', window: w, screenW: 1920, newTab: popup, dialogsBefore: d0, dialogsAfter: d1, docScrollW: await page.evaluate(() => document.documentElement.scrollWidth), clientWidth: await page.evaluate(() => document.documentElement.clientWidth) });
    await browser.close();
  }
}

(async () => {
  const w = process.argv[2];
  if (!w || w === 'touch') await touchAndMouse();
  if (!w || w === 'keyboard') await keyboard();
  if (!w || w === 'desktop') await desktopRow();
  console.log('done2', w || 'all');
})().catch(e => { console.error(e); process.exit(1); });
