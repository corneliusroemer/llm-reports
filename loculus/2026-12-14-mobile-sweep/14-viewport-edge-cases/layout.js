// Sections 1 (320px + landscape), 2 (breakpoints, tablets, screen.width), 3 (text size / 200% zoom), 6 (dark, reduced motion).
const { open, state, BASE, IPHONE_UA, ANDROID_UA, IPAD_UA } = require('./lib.js');
const fs = require('fs');
const OUT = process.env.OUT || '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/data/layout.jsonl';
const log = (o) => { fs.appendFileSync(OUT, JSON.stringify(o) + '\n'); console.log(JSON.stringify(o).slice(0, 400)); };

const PAGES = {
  landing: '/', organism: '/zika', search: '/zika/search', cchfSearch: '/cchf/search',
  seq: '/seq/PP_0081VV4.3', docs: '/docs/how-to/upload-sequences',
};
const DEVICES = {
  se320: { w: 320, h: 568, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA },
  and360: { w: 360, h: 740, mobile: true, touch: true, dsf: 3, ua: ANDROID_UA },
  ip390: { w: 390, h: 844, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA },
  landIp844x390: { w: 844, h: 390, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA },
  landAnd915x412: { w: 915, h: 412, mobile: true, touch: true, dsf: 2.625, ua: ANDROID_UA },
};

async function staticSweep(which) {
  for (const [dn, spec] of Object.entries(DEVICES)) {
    if (which && !which.includes(dn)) continue;
    const { browser, page } = await open(spec);
    for (const [pn, path] of Object.entries(PAGES)) {
      try {
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        log({ section: 'static', device: dn, page: pn, ...(await state(page)) });
      } catch (e) { log({ section: 'static', device: dn, page: pn, error: String(e).slice(0, 200) }); }
    }
    await browser.close();
  }
}

// Open states at small and landscape sizes.
async function openStates() {
  for (const dn of ['se320', 'ip390', 'landAnd915x412', 'landIp844x390']) {
    const { browser, page } = await open(DEVICES[dn]);
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    const modifyVisible = await page.getByText('Modify search query').first().isVisible();
    log({ section: 'open-search-panel-trigger', device: dn, modifyVisible });
    if (modifyVisible) { await page.getByText('Modify search query').first().tap(); await page.waitForTimeout(600); }
    const panel = await page.evaluate(() => {
      const sub = [...document.querySelectorAll('button')].find(b => /^Search$/.test(b.textContent.trim()));
      const r = sub && sub.getBoundingClientRect();
      const form = sub && sub.closest('form');
      let scroller = null;
      for (let a = sub; a; a = a.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight) { scroller = a; break; } }
      const sr = scroller && scroller.getBoundingClientRect();
      return { innerH: innerHeight, submitBottom: r && Math.round(r.bottom), submitVisible: !!r && r.bottom <= innerHeight && r.top >= 0,
        scroller: scroller ? { h: Math.round(sr.height), top: Math.round(sr.top), scrollH: scroller.scrollHeight, clientH: scroller.clientHeight } : null,
        hasForm: !!form };
    });
    log({ section: 'open-search-panel', device: dn, ...panel, ...(await state(page)) });
    await page.screenshot({ path: `${process.env.D14 || '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases'}/shots/search-panel-${dn}.png` });
    await browser.close();
    const b2 = await open(DEVICES[dn]);
    await b2.page.goto(BASE + '/zika', { waitUntil: 'networkidle' });
    const menuBtn = b2.page.getByRole('button', { name: 'Open main menu' });
    if (await menuBtn.isVisible()) { await menuBtn.tap(); await b2.page.waitForTimeout(500); } else { log({ section: 'open-sandwich-trigger', device: dn, menuButtonVisible: false }); await b2.browser.close(); continue; }
    const menu = await b2.page.evaluate(() => {
      const m = document.querySelector('.h-screen.fixed, [class*="h-screen"][class*="fixed"]');
      const r = m && m.getBoundingClientRect();
      const inner = m && m.querySelector('.overflow-y-auto');
      return { menuRect: r && { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }, innerScroll: inner && { sh: inner.scrollHeight, ch: inner.clientHeight } };
    });
    log({ section: 'open-sandwich', device: dn, ...menu, ...(await state(b2.page)) });
    await b2.page.screenshot({ path: `${process.env.D14 || '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases'}/shots/sandwich-${dn}.png` });
    await b2.browser.close();
  }
}

// Breakpoint boundaries on the search page (desktop UA, no touch, so only layout is varied).
async function breakpoints() {
  for (const w of [639, 640, 767, 768, 1023, 1024]) {
    const { browser, page } = await open({ w, h: 900, mobile: false, touch: false, dsf: 1 });
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    const flags = await page.evaluate(() => ({
      modifyBtnVisible: [...document.querySelectorAll('button')].some(b => b.textContent.includes('Modify search query') && b.getClientRects().length && getComputedStyle(b.closest('div')).display !== 'none'),
      mobileMenuButtonVisible: !!([...document.querySelectorAll('button[aria-label="Open main menu"]')].find(b => b.getClientRects().length)),
      headerBottom: Math.round(document.querySelector('header').getBoundingClientRect().bottom),
    }));
    log({ section: 'breakpoint', width: w, ...flags, ...(await state(page)) });
    await browser.close();
  }
}

// Tablets: iPad portrait/landscape with touch. Row tap behaviour depends on screen.width (Table.tsx:236).
async function tablets() {
  const cases = [
    { w: 768, h: 1024, screenW: 768 }, { w: 1024, h: 768, screenW: 1024 },
    { w: 820, h: 1180, screenW: 820 }, { w: 1180, h: 820, screenW: 1180 },
    { w: 1180, h: 820, screenW: 820, label: 'landscape but iOS-style portrait screen.width' },
  ];
  for (const c of cases) {
    const { browser, page } = await open({ w: c.w, h: c.h, mobile: true, touch: true, dsf: 2, ua: IPAD_UA, screenW: c.screenW });
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    await page.waitForSelector('tbody tr', { timeout: 25000 }).catch(() => {});
    const pagesBefore = browser.contexts()[0].pages().length;
    const dialogBefore = await page.locator('[role="dialog"]').count();
    const popupP = page.waitForEvent('popup', { timeout: 3000 }).then(() => 'new-tab').catch(() => null);
    await page.locator('tbody tr td').nth(4).tap().catch(e => log({ error: 'tap ' + String(e).slice(0, 120) }));
    const popup = await popupP;
    await page.waitForTimeout(700);
    const preview = (await page.locator('[role="dialog"]').count()) > dialogBefore;
    log({ section: 'tablet-row-tap', ...c, ua: 'iPad', rowTap: popup || (preview ? 'preview-dialog' : 'nothing'), ...(await state(page)) });
    await browser.close();
  }
  // Desktop window: screen.width is the monitor, not the window (emulated as 1920).
  for (const w of [600, 1280]) {
    const { browser, page } = await open({ w, h: 900, mobile: false, touch: false, dsf: 1, screenW: 1920 });
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    await page.waitForSelector('tbody tr', { timeout: 25000 }).catch(() => {});
    const popupP = page.waitForEvent('popup', { timeout: 3000 }).then(() => 'new-tab').catch(() => null);
    await page.locator('tbody tr td').nth(4).click();
    const popup = await popupP;
    await page.waitForTimeout(700);
    log({ section: 'desktop-row-click', window: w, screenW: 1920, rowClick: popup || 'preview-or-nothing', ...(await state(page)) });
    await browser.close();
  }
}

// Text size: root font 20px (approximates a large-text setting, all rem-based sizes scale) and 200% zoom (390 CSS px -> 195 CSS px viewport).
async function textZoom() {
  const cases = [
    { name: 'root20px-390', spec: DEVICES.ip390, font: '20px' },
    { name: 'root20px-320', spec: DEVICES.se320, font: '20px' },
    { name: 'zoom200-of-390 (195px)', spec: { w: 195, h: 422, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA }, font: null },
  ];
  for (const c of cases) {
    const { browser, page } = await open(c.spec);
    for (const [pn, path] of [['search', '/zika/search'], ['seq', '/seq/PP_0081VV4.3'], ['docs', '/docs/how-to/upload-sequences'], ['landing', '/']]) {
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      if (c.font) await page.evaluate((f) => { document.documentElement.style.fontSize = f; }, c.font);
      await page.waitForTimeout(300);
      const clip = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('button, a, input, select, label, h1, h2, h3, span, p')) {
          const cs = getComputedStyle(el);
          if (el.getClientRects().length === 0) continue;
          if (cs.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && cs.whiteSpace === 'nowrap') out.push((el.textContent || '').trim().slice(0, 30));
        }
        return { nowrapOverflow: out.length, examples: out.slice(0, 4) };
      });
      log({ section: 'text-zoom', case: c.name, page: pn, ...clip, ...(await state(page)) });
      if (pn === 'search') await page.screenshot({ path: `/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/shots/zoom-${c.name.replace(/[^a-z0-9]+/gi, '_')}-search.png` });
    }
    await browser.close();
  }
}

// Dark mode and reduced motion: does the site have dark styling, and does it honour reduced motion?
async function darkAndMotion() {
  for (const [label, opts] of [['dark', { dark: true }], ['light', {}], ['reduce-motion', { reduceMotion: true }]]) {
    const { browser, page } = await open({ ...DEVICES.ip390, ...opts });
    await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
    const cs = await page.evaluate(() => {
      const bodyCs = getComputedStyle(document.body);
      const html = getComputedStyle(document.documentElement);
      const sb = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Modify search query'));
      const menu = getComputedStyle(document.querySelector('header'));
      return { prefersDark: matchMedia('(prefers-color-scheme: dark)').matches, prefersReduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
        htmlColorScheme: html.colorScheme, bodyBg: bodyCs.backgroundColor, bodyColor: bodyCs.color, headerBg: menu.backgroundColor,
        darkClassOnHtml: document.documentElement.classList.contains('dark'), modifyBtnBg: sb && getComputedStyle(sb).backgroundColor };
    });
    log({ section: 'dark-motion', mode: label, ...cs });
    if (label === 'dark') await page.screenshot({ path: '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/14-viewport-edge-cases/shots/dark-search-390.png' });
    await browser.close();
  }
}

(async () => {
  const which = process.argv[2];
  if (!which || which === 'static') await staticSweep(process.argv[3] ? process.argv[3].split(',') : null);
  if (!which || which === 'open') await openStates();
  if (!which || which === 'bp') await breakpoints();
  if (!which || which === 'tablet') await tablets();
  if (!which || which === 'zoom') await textZoom();
  if (!which || which === 'dark') await darkAndMotion();
  console.log('done', which || 'all');
})().catch(e => { console.error(e); process.exit(1); });
