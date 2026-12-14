// Usage: node wrapcheck.js ACC -> at 390, expand up to 6 "Show more" then report the widest rendered leaf token containers:
// their box width, scrollWidth vs clientWidth (scrollWidth > clientWidth means the content is clipped or overflowing its box), word-break and overflow-wrap.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); page.setDefaultTimeout(30000);
  await page.goto(`https://pathoplexus.org/seq/${process.argv[2]}`, { waitUntil: 'networkidle', timeout: 90000 }); await page.waitForTimeout(800);
  await page.evaluate(() => { const bs = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Show more'); for (let i = 0; i < Math.min(bs.length, 6); i++) { const x = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Show more')[0]; if (x) x.click(); } });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const hits = [];
    for (const e of document.querySelectorAll('body *')) {
      if (e.children.length) continue; const t = (e.textContent || '').trim();
      if (t.length < 200 || /\s/.test(t.slice(0, 120))) continue;
      const cs = getComputedStyle(e), rr = e.getBoundingClientRect();
      hits.push({ len: t.length, tag: e.tagName, boxW: Math.round(rr.width), right: Math.round(rr.right), sW: e.scrollWidth, cW: e.clientWidth, wb: cs.wordBreak, ow: cs.overflowWrap, ws: cs.whiteSpace, parentOverflowX: getComputedStyle(e.parentElement).overflowX });
    }
    return { docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth, hits: hits.slice(0, 5) };
  });
  console.log(JSON.stringify(r, null, 1)); await b.close();
})();
