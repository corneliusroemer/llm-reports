// Usage: node search-tip.js  -> zika search page, long-value columns on, 360px and 390px.
// Taps truncated cells, swipes the table, records overflow (scrollWidth vs clientWidth), visualViewport.scale,
// and the #table-tip box size/position (its height vs innerHeight, whether it is clipped at the bottom).
const { chromium } = require('playwright');
const COLS = ['authors','authorAffiliations','comment','insdcAccessionFull','biosampleAccession','bioprojectAccession','sequencedByOrganization','submitter','groupName','sampleCollectionDate'];
const url = 'https://pathoplexus.org/zika/search?' + COLS.map(c => `column_${c}=true`).join('&');
const measure = (page, tag) => page.evaluate((tag) => {
  const de = document.documentElement; const t = document.querySelector('#table-tip');
  let tip = null;
  if (t && t.getClientRects().length) { const r = t.getBoundingClientRect(); tip = { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), vh: innerHeight, text: t.textContent.length }; }
  const sc = document.querySelector('.overflow-x-scroll');
  return { tag, scrollW: de.scrollWidth, clientW: de.clientWidth, scale: +visualViewport.scale.toFixed(2), tip, tableScroll: sc ? { sw: sc.scrollWidth, cw: sc.clientWidth, sl: Math.round(sc.scrollLeft) } : null };
}, tag);
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    await page.goto(url, { waitUntil: 'networkidle' });
    console.log(JSON.stringify(await measure(page, `w${w} loaded`)));
    const rows = await page.locator('td [data-tooltip-id="table-tip"]').count();
    console.log(`w${w} truncated cells: ${rows}`);
    // tap each of the first few truncated cells, longest first by text length
    const cells = page.locator('td [data-tooltip-id="table-tip"]');
    const n = Math.min(rows, 4);
    for (let i = 0; i < n; i++) {
      const c = cells.nth(i);
      await c.scrollIntoViewIfNeeded();
      await c.tap({ timeout: 5000 }).catch(e => console.log('tap err', String(e).slice(0, 100)));
      await page.waitForTimeout(400);
      console.log(JSON.stringify(await measure(page, `w${w} tap#${i} "${(await c.textContent()).slice(0, 20)}"`)));
      await page.screenshot({ path: `shots/search-w${w}-tap${i}.png` });
      // swipe-equivalent: scroll the table to the far right, then back
      await page.locator('.overflow-x-scroll').first().evaluate(el => { el.scrollLeft = el.scrollWidth; });
      await page.waitForTimeout(300);
      console.log(JSON.stringify(await measure(page, `w${w} tap#${i} table scrolled right`)));
      await page.locator('.overflow-x-scroll').first().evaluate(el => { el.scrollLeft = 0; });
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(200);
    }
    await ctx.close();
  }
  await b.close();
})();
