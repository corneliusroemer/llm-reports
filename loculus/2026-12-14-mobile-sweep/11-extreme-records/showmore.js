// Usage: node showmore.js ACC [ACC...] -> /seq/ACC at 360 and 390: expand each "Show more" in order, measure after each.
// Metric: documentElement.scrollWidth vs clientWidth. Scale is corroboration only. Read-only: only disclosure toggles are clicked.
const { chromium } = require('playwright');
const measure = (page) => page.evaluate(() => {
  const de = document.documentElement, cw = de.clientWidth;
  const longest = [...document.querySelectorAll('body *')].filter(e => !e.children.length).map(e => e.textContent.trim().length).sort((a,b)=>b-a)[0];
  const wide = [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > cw + 1; });
  const outer = wide.filter(e => !wide.some(o => o !== e && o.contains(e)));
  const info = outer.slice(0, 2).map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 40), R: Math.round(r.right), txt: (e.textContent || '').trim().slice(0, 20) }; });
  return { sW: de.scrollWidth, cW: cw, scale: +visualViewport.scale.toFixed(2), longestLeaf: longest, outer: info };
});
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); page.setDefaultTimeout(60000);
    for (const acc of process.argv.slice(2)) {
      const rec = { acc, w, steps: [] };
      try {
        await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 90000 });
        await page.waitForTimeout(800);
        rec.steps.push({ step: 'load', ...(await measure(page)) });
        const n = await page.getByRole('button', { name: 'Show more' }).count();
        rec.showMoreCount = n;
        for (let i = 0; i < Math.min(n, 12); i++) {
          const btn = page.getByRole('button', { name: 'Show more' }).nth(i);
          await btn.scrollIntoViewIfNeeded();
          await btn.tap({ timeout: 5000 }).catch(e => rec.steps.push({ step: `tap${i}`, tapFailed: String(e).slice(0, 80) }));
          await page.waitForTimeout(300);
          const m = await measure(page);
          if (m.sW > m.cW || i < 2) rec.steps.push({ step: `after show-more#${i}`, ...m });
        }
        await page.screenshot({ path: `shots/showmore-${acc}-${w}.png`, fullPage: false });
        rec.final = await measure(page);
      } catch (e) { rec.err = String(e).slice(0, 200); }
      console.log(JSON.stringify(rec));
    }
    await ctx.close();
  }
  await b.close();
})();
