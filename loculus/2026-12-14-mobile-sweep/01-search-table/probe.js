// Usage: node probe.js <url> <deviceKey> <outPrefix>
const { chromium, devices } = require('playwright');
const [url, devKey, out] = process.argv.slice(2);
const DEV = {
  'pixel7': devices['Pixel 7'],
  'iphone13': devices['iPhone 13'],
  'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: undefined },
}[devKey];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...DEV });
  const p = await ctx.newPage();
  p.on('popup', (pp) => console.log('POPUP opened:', pp.url()));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  const state = (label) => p.evaluate((label) => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const bar = document.querySelector('div[style*="position: fixed"][style*="bottom: 3px"]');
    const rows = document.querySelectorAll('[data-testid="sequence-row"]');
    return { label, innerW: innerWidth, innerH: innerHeight, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale,
      pinnedBar: r(bar), lastRow: r(rows[rows.length - 1]), nRows: rows.length,
      pagination: r(document.querySelector('nav[aria-label="pagination"]')) };
  }, label);
  console.log(JSON.stringify(await state('loaded')));
  // scroll to bottom of table region
  await p.evaluate(() => { const row = document.querySelectorAll('[data-testid="sequence-row"]'); row[row.length-1].scrollIntoView({block:'center'}); });
  await p.waitForTimeout(400);
  console.log(JSON.stringify(await state('lastRow centred')));
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(400);
  console.log(JSON.stringify(await state('page bottom')));
  await p.screenshot({ path: `${out}-bottom.png` });
  // hit-test: what element is at the pinned bar centre and at the pagination's centre
  console.log(JSON.stringify(await p.evaluate(() => {
    const hit = (x, y) => { const e = document.elementFromPoint(x, y); return e ? (e.tagName + '.' + (e.className && e.className.baseVal === undefined ? e.className : '')).slice(0, 120) : null; };
    const bar = document.querySelector('div[style*="position: fixed"][style*="bottom: 3px"]');
    const rr = bar && bar.getBoundingClientRect();
    return { hitAtBar: rr ? hit(rr.left + rr.width/2, rr.top + rr.height/2) : null };
  })));
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  // tap sizes
  console.log(JSON.stringify(await p.evaluate(() => {
    const sz = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
    const ths = [...document.querySelectorAll('thead th')].map(th => ({ t: th.textContent.trim().slice(0,20), size: sz(th) })).slice(0, 6);
    const cb = document.querySelector('tbody td input[type=checkbox]');
    const cbTd = cb && cb.parentElement;
    const pg = [...document.querySelectorAll('nav[aria-label="pagination"] button')].slice(0, 3).map(sz);
    const x = document.querySelector('thead th svg');
    return { headers: ths, checkboxTd: sz(cbTd), checkboxInput: sz(cb), pagerBtn: pg, clearX: sz(x) };
  })));
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
