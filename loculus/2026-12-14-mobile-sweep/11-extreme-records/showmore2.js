// Usage: node showmore2.js ACC [ACC...] -> /seq/ACC at 360 and 390. Loads, measures, then expands up to 6 "Show more"
// disclosures in page order (element.click() inside the page, so no per-button Playwright timeouts), measuring after each.
// Metric: documentElement.scrollWidth vs clientWidth (clean = sW <= cW). Scale is corroboration only.
const { chromium } = require('playwright');
const measure = (page) => page.evaluate(() => {
  const de = document.documentElement, cw = de.clientWidth;
  const wide = [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > cw + 1; });
  const outer = wide.filter(e => !wide.some(o => o !== e && o.contains(e))).filter(e => !e.closest('.fixed'));
  return { sW: de.scrollWidth, cW: cw, scale: +visualViewport.scale.toFixed(2), outer: outer.slice(0, 2).map(e => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)} R${Math.round(e.getBoundingClientRect().right)} "${(e.textContent || '').trim().slice(0, 25)}"`) };
});
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    for (const acc of process.argv.slice(2)) {
      const rec = { acc, w, steps: [] };
      try {
        await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 90000 });
        await page.waitForTimeout(800);
        rec.steps.push({ step: 'load', ...(await measure(page)) });
        const n = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Show more').length);
        rec.showMoreCount = n;
        for (let i = 0; i < Math.min(n, 6); i++) {
          await page.evaluate((i) => { const bs = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Show more'); bs[i].scrollIntoView({ block: 'center' }); bs[i].click(); }, i);
          await page.waitForTimeout(250);
          rec.steps.push({ step: `show-more#${i}`, ...(await measure(page)) });
        }
        await page.screenshot({ path: `shots/showmore2-${acc}-${w}.png` });
      } catch (e) { rec.err = String(e).slice(0, 160); }
      console.log(JSON.stringify(rec));
    }
    await ctx.close();
  }
  await b.close();
})();
