// Usage: node longtext.js ACC [ACC...] -> at 390: find rendered elements holding a long unbroken value
// (textContent >= 300 chars, no spaces in first 200 chars), report their box, computed overflow/word-break, and whether they wrap.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  for (const acc of process.argv.slice(2)) {
    await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const hits = [];
      for (const e of document.querySelectorAll('body *')) {
        if (e.children.length > 0) continue;
        const t = (e.textContent || '').trim();
        if (t.length < 300 || /\s/.test(t.slice(0, 200))) continue;
        const cs = getComputedStyle(e), r = e.getBoundingClientRect();
        const inScroller = (() => { for (let a = e.parentElement; a; a = a.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) return true; return false; })();
        hits.push({ tag: e.tagName, len: t.length, cls: String(e.className).slice(0, 40), wordBreak: cs.wordBreak, overflowWrap: cs.overflowWrap, ws: cs.whiteSpace,
          boxW: Math.round(r.width), scrollW: e.scrollWidth, clientW: e.clientWidth, right: Math.round(r.right), inScroller });
      }
      return { docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth, hits: hits.slice(0, 4), count: hits.length };
    });
    console.log(JSON.stringify({ acc, ...r }));
  }
  await b.close();
})();
