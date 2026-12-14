// Usage: node search-tip2.js  -> zika search with long-value columns on; corrected step order (per 00-tooltip-scroll-zoom/repro.js):
//   load -> scroll table to the right end -> tap a truncated cell that is VISIBLE there -> measure -> scrollLeft=0 -> measure -> Escape -> measure.
// Devices: Pixel 7 (412, as in repro.js), 390 and 360. Metric: documentElement.scrollWidth vs clientWidth. Scale is corroboration only.
const { chromium, devices } = require('playwright');
const COLS = ['authors','authorAffiliations','comment','insdcAccessionFull','biosampleAccession','bioprojectAccession','sequencedByOrganization','submitter','groupName','sampleCollectionDate'];
const url = 'https://pathoplexus.org/zika/search?' + COLS.map(c => `column_${c}=true`).join('&');
const DEV = { pixel7: { ...devices['Pixel 7'] }, w390: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, w360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } };
const measure = (page, tag) => page.evaluate((tag) => {
  const de = document.documentElement; const t = document.querySelector('#table-tip');
  let tip = null; if (t && t.getClientRects().length) { const r = t.getBoundingClientRect(); tip = { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight }; }
  const sc = document.querySelector('.overflow-x-scroll');
  return { tag, sW: de.scrollWidth, cW: de.clientWidth, scale: +visualViewport.scale.toFixed(2), tip, tableSL: sc ? Math.round(sc.scrollLeft) : null };
}, tag);
(async () => {
  const b = await chromium.launch();
  for (const [name, dev] of Object.entries(DEV)) {
    const ctx = await b.newContext(dev); const page = await ctx.newPage(); page.setDefaultTimeout(60000);
    await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 }); await page.waitForTimeout(1000);
    const sc = page.locator('.overflow-x-scroll').first();
    console.log(JSON.stringify(await measure(page, `${name} loaded`)));
    // Scroll right, to the end first (the rightmost columns are not truncated; report what is visible there).
    await sc.evaluate(el => { el.scrollLeft = el.scrollWidth; }); await page.waitForTimeout(400);
    console.log(JSON.stringify(await measure(page, `${name} table scrolled to right end`)));
    // Scroll back to a position where the first row's Authors cell is inside the scroller, then tap it.
    const target = await page.evaluate(() => {
      const sc = document.querySelector('.overflow-x-scroll'); const scr = sc.getBoundingClientRect();
      const c = document.querySelector('tbody tr td:nth-child(7) [data-tooltip-id="table-tip"]');
      if (!c) return null; const r = c.getBoundingClientRect();
      return { sl: Math.max(0, Math.round(sc.scrollLeft + (r.left - scr.left) - 40)) };
    });
    await sc.evaluate((el, x) => { el.scrollLeft = x; }, target ? target.sl : 600); await page.waitForTimeout(400);
    console.log(JSON.stringify(await measure(page, `${name} table scrolled to Authors column`)));
    const cell = page.locator('tbody tr td:nth-child(7) [data-tooltip-id="table-tip"]').first();
    const vis = await cell.evaluate(c => { const sc = document.querySelector('.overflow-x-scroll').getBoundingClientRect(); const r = c.getBoundingClientRect(); return r.left >= sc.left && r.right <= sc.right; });
    console.log(`${name} Authors cell in view: ${vis}`);
    if (vis) {
      await cell.tap({ timeout: 5000 }).catch(e => console.log('tap failed', String(e).slice(0, 120)));
      await page.waitForTimeout(500);
      console.log(JSON.stringify(await measure(page, `${name} tapped Authors cell (table mid-scroll)`)));
      await page.screenshot({ path: `shots/tip2-${name}-tapped.png` });
      await sc.evaluate(el => { el.scrollLeft = 0; }); await page.waitForTimeout(400);
      console.log(JSON.stringify(await measure(page, `${name} tip open, table scrollLeft=0`)));
      await page.screenshot({ path: `shots/tip2-${name}-back.png` });
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      console.log(JSON.stringify(await measure(page, `${name} after Escape`)));
    }
    await ctx.close();
  }
  await b.close();
})();
