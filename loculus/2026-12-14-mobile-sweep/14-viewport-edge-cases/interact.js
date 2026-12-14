// Section 4 (touch gestures via CDP Input.dispatchTouchEvent) and section 5 (virtual keyboard simulation).
const { open, state, BASE, IPHONE_UA } = require('./lib.js');
const fs = require('fs');
const OUT = '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/data/interact.jsonl';
const log = (o) => { fs.appendFileSync(OUT, JSON.stringify(o) + '\n'); console.log(JSON.stringify(o).slice(0, 500)); };
const SPEC = { w: 390, h: 844, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA };

// Touch drag through CDP, in N steps, like a finger swipe.
async function touchDrag(cdp, from, to, steps = 12, holdMs = 0) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  if (holdMs) await new Promise(r => setTimeout(r, holdMs));
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
    await new Promise(r => setTimeout(r, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise(r => setTimeout(r, 400));
}

// Find the table's custom scrollbar handle and the element it belongs to.
async function handleRect(page) {
  return page.evaluate(() => {
    const cands = [...document.querySelectorAll('div.bg-gray-400')].filter(d => d.style.borderRadius === '6px' && d.style.position === 'absolute' && d.getClientRects().length);
    const h = cands[0];
    if (!h) return null;
    const r = h.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, pinnedAncestor: !!h.closest('[style*="position: fixed"]') };
  });
}

async function scrollerInfo(page) {
  return page.evaluate(() => {
    const s = document.querySelector('.overflow-x-scroll');
    if (!s) return null;
    const r = s.getBoundingClientRect();
    return { scrollLeft: Math.round(s.scrollLeft), max: s.scrollWidth - s.clientWidth, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
  });
}

async function touchSection() {
  const { browser, ctx, page } = await open(SPEC);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
  await page.waitForSelector('tbody tr', { timeout: 25000 }).catch(() => {});
  // Scroll the page so the table's bottom is below the fold and the scrollbar is pinned to the window.
  await page.evaluate(() => { const s = document.querySelector('.overflow-x-scroll'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 200); });
  await page.waitForTimeout(400);
  const hr = await handleRect(page);
  let s0 = await scrollerInfo(page);
  log({ section: 'touch', case: 'scrollbar-handle-state', handle: hr, scroller: s0, rangeInputs: await page.locator('input[type=range]').count() });
  if (hr) {
    await touchDrag(cdp, { x: hr.x, y: hr.y }, { x: hr.x + 120, y: hr.y });
    const s1 = await scrollerInfo(page);
    log({ section: 'touch', case: 'scrollbar-handle-touch-drag-right-120px', scrollLeftBefore: s0 && s0.scrollLeft, scrollLeftAfter: s1 && s1.scrollLeft });
    // Control: the same drag with the mouse.
    await page.mouse.move(hr.x, hr.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(hr.x - 10 * i, hr.y); }
    await page.mouse.up(); await page.waitForTimeout(300);
    const s2 = await scrollerInfo(page);
    log({ section: 'touch', case: 'scrollbar-handle-mouse-drag-left-120px (control)', scrollLeftBefore: s1 && s1.scrollLeft, scrollLeftAfter: s2 && s2.scrollLeft });
  }
  // Table body swipe: finger moves left across a row, which should scroll the table sideways.
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.overflow-x-scroll').getBoundingClientRect().top + scrollY - 150));
  await page.waitForTimeout(300);
  const bodyY = await page.evaluate(() => { const r = document.querySelector('tbody tr').getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
  s0 = await scrollerInfo(page);
  await touchDrag(cdp, { x: 320, y: bodyY }, { x: 120, y: bodyY });
  const s3 = await scrollerInfo(page);
  log({ section: 'touch', case: 'table-body-swipe-left-200px', rowY: bodyY, scrollLeftBefore: s0.scrollLeft, scrollLeftAfter: s3.scrollLeft, max: s3.max });
  // Long press on a sequence link: does anything show a context menu, and does a contextmenu handler exist?
  await page.evaluate(() => { window.__ctx = 0; document.addEventListener('contextmenu', () => { window.__ctx++; }); });
  const linkBox = await page.evaluate(() => { const a = document.querySelector('td a'); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.left + 8, y: r.top + r.height / 2 }; });
  if (linkBox) {
    await touchDrag(cdp, linkBox, linkBox, 1, 900);
    log({ section: 'touch', case: 'long-press-900ms-on-accession-link', contextmenuEvents: await page.evaluate(() => window.__ctx) });
  }
  // Search panel scroll by touch.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByText('Modify search query').first().tap();
  await page.waitForTimeout(600);
  const panelScroller = await page.evaluate(() => {
    const el = document.querySelector('input[placeholder], input');
    for (let a = el; a; a = a.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight + 10) { const r = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, sh: a.scrollHeight, ch: a.clientHeight }; } }
    return null;
  });
  if (panelScroller) {
    const x = (panelScroller.left + panelScroller.right) / 2;
    const b = await page.evaluate(() => { let el = document.querySelector('input'); for (let a = el; a; a = a.parentElement) if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight + 10) return a; return null; });
    const top0 = await page.evaluate(() => { let el = document.querySelector('input'); for (let a = el; a; a = a.parentElement) if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight + 10) return a.scrollTop; return null; });
    await touchDrag(cdp, { x, y: panelScroller.bottom - 150 }, { x, y: panelScroller.bottom - 450 });
    const top1 = await page.evaluate(() => { let el = document.querySelector('input'); for (let a = el; a; a = a.parentElement) if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight + 10) return a.scrollTop; return null; });
    log({ section: 'touch', case: 'search-panel-swipe-up-300px', panel: panelScroller, scrollTopBefore: top0, scrollTopAfter: top1 });
  } else log({ section: 'touch', case: 'search-panel-swipe', note: 'no scrollable ancestor found' });
  await page.screenshot({ path: '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/shots/touch-search-panel-390.png' });
  await browser.close();
}

async function seqSection() {
  const { browser, ctx, page } = await open(SPEC);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(BASE + '/seq/PP_0081VV4.3', { waitUntil: 'networkidle' });
  const scrollers = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2).map(e => ({ tag: e.tagName, cls: String(e.className).slice(0, 60), sw: e.scrollWidth, cw: e.clientWidth, text: e.textContent.trim().slice(0, 40) })));
  log({ section: 'touch', case: 'seq-page-horizontal-scrollers', scrollers, rangeInputs: await page.locator('input[type=range]').count() });
  if (scrollers.length) {
    const r = await page.evaluate(() => { const e = [...document.querySelectorAll('*')].find(e => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2); const b = e.getBoundingClientRect(); e.scrollIntoView({ block: 'center' }); const b2 = e.getBoundingClientRect(); return { x: b2.left + b2.width * 0.7, y: (b2.top + b2.bottom) / 2, before: e.scrollLeft }; });
    await touchDrag(cdp, { x: r.x, y: r.y }, { x: r.x - 150, y: r.y });
    const after = await page.evaluate(() => { const e = [...document.querySelectorAll('*')].find(e => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2); return e.scrollLeft; });
    log({ section: 'touch', case: 'seq-scroller-swipe-left-150px', scrollLeftBefore: r.before, scrollLeftAfter: after });
  }
  await browser.close();
}

// Section 5: virtual keyboard. Chromium emulation shrinks the layout viewport (Android-like behaviour).
async function keyboardSection() {
  const { browser, page } = await open(SPEC);
  await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
  const acc = page.locator('form[nav-accession-search-form] input').first();
  await acc.tap();
  await page.waitForTimeout(200);
  const before = await state(page);
  const rectBefore = await acc.boundingBox();
  await page.setViewportSize({ width: 390, height: 422 });
  await page.waitForTimeout(400);
  const cov = await page.evaluate(() => {
    const i = document.querySelector('form[nav-accession-search-form] input'); const r = i.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { focused: document.activeElement === i, inputTop: Math.round(r.top), inputBottom: Math.round(r.bottom), innerH: innerHeight, hitIsInput: !!hit && (hit === i || i.contains(hit)), hitTag: hit && hit.tagName + '.' + String(hit.className).slice(0, 40) };
  });
  log({ section: 'keyboard', case: 'header-accession-input-after-keyboard', rectBefore, ...cov, docScrollW: before.docScrollW, clientWidth: before.clientWidth });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);

  // Search form text field inside the open panel, which sits lower on screen.
  await page.getByText('Modify search query').first().tap();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const lab = [...document.querySelectorAll('span,label,div')].find(e => e.children.length === 0 && /^Identifier \(INSDC/.test(e.textContent.trim()));
    let el = lab; let inp = null; for (let a = lab; a && !inp; a = a.parentElement) inp = a.querySelector('input');
    if (inp) inp.setAttribute('data-t14', '1');
  });
  const field = page.locator('[data-t14="1"]');
  if (await field.count()) {
    await field.tap();
    await page.waitForTimeout(200);
    const fb = await field.boundingBox();
    await page.setViewportSize({ width: 390, height: 422 });
    await page.waitForTimeout(400);
    const c = await page.evaluate(() => {
      const i = document.querySelector('[data-t14="1"]'); const r = i.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { inputTop: Math.round(r.top), inputBottom: Math.round(r.bottom), innerH: innerHeight, focused: document.activeElement === i, hitIsInput: !!hit && (hit === i || i.contains(hit)), hitTag: hit && hit.tagName + '.' + String(hit.className).slice(0, 50) };
    });
    log({ section: 'keyboard', case: 'search-form-identifier-field-after-keyboard', boxBefore: fb, ...c });
    await page.screenshot({ path: '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/shots/keyboard-search-field-422h.png' });
  } else log({ section: 'keyboard', case: 'search-form-identifier-field', note: 'field not found' });
  await browser.close();
}

(async () => {
  const which = process.argv[2];
  if (!which || which === 'touch') await touchSection();
  if (!which || which === 'seq') await seqSection();
  if (!which || which === 'keyboard') await keyboardSection();
  console.log('done', which || 'all');
})().catch(e => { console.error(e); process.exit(1); });
