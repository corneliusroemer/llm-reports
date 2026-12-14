// Usage: node pinned.js <url> <deviceKey>   -- pinned scrollbar hit-testing, geometry after orientation change
const { chromium, devices } = require('playwright');
const [url, devKey] = process.argv.slice(2);
const DEV = {
  'pixel7': devices['Pixel 7'],
  'iphone13': devices['iPhone 13'],
  'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
}[devKey];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...DEV })).newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  await p.waitForTimeout(500);
  const probe = (label) => p.evaluate((label) => {
    const bar = document.querySelector('div[style*="position: fixed"][style*="bottom: 3px"]');
    const scroller = document.querySelector('.overflow-x-scroll');
    const sr = scroller.getBoundingClientRect();
    const br = bar && bar.getBoundingClientRect();
    let hit = null;
    if (br) { const e = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2); hit = e && e.tagName; }
    // row under the bar: first row whose rect intersects bar's vertical band
    const rows = [...document.querySelectorAll('[data-testid="sequence-row"]')];
    const under = br ? rows.find(r => { const b2 = r.getBoundingClientRect(); return b2.top < br.bottom && b2.bottom > br.top; }) : null;
    const pick = (el) => el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom) } : null;
    return { label, innerW: innerWidth, innerH: innerHeight, docScrollW: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(2),
      pinned: !!bar, bar: br && [Math.round(br.left), Math.round(br.right), Math.round(br.top), Math.round(br.bottom)],
      scroller: [Math.round(sr.left), Math.round(sr.right)], barHitTag: hit, rowUnderBar: pick(under), scrollY: Math.round(scrollY) };
  }, label);
  // scroll so the table top is visible but table bottom is below the fold
  await p.evaluate(() => { const t = document.querySelector('[data-testid="sequence-row"]'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 200); });
  await p.waitForTimeout(400);
  console.log(JSON.stringify(await probe('portrait, table partly visible')));
  await p.screenshot({ path: `shots/${devKey}-pinned-portrait.png` });
  // hit test a 10px bar: tap middle of bar, does it start a drag/scroll? check tap on bar at 3 x positions
  await p.setViewportSize({ width: 740, height: 360 });
  await p.waitForTimeout(600);
  console.log(JSON.stringify(await probe('landscape 740x360')));
  await p.screenshot({ path: `shots/${devKey}-pinned-landscape.png` });
  await p.setViewportSize({ width: 360, height: 740 });
  await p.waitForTimeout(600);
  console.log(JSON.stringify(await probe('back to 360x740')));
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
