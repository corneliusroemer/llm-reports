// Usage: node seq-check2.js ACC [ACC...] -> /seq/<acc> at 360 and 390 (Chromium, isMobile, touch).
// Metric: documentElement.scrollWidth vs clientWidth (clean = sW <= cW). Scale is recorded as corroboration only.
// Steps: load -> measure; tap each link-menu button (one at a time, Escape between) -> measure after each;
// culprit = outermost element whose rect.right > clientWidth outside fixed/overflow-clipped ancestors.
const { chromium } = require('playwright');
const accs = process.argv.slice(2);
const culprit = () => document.querySelectorAll('body *'); // placeholder for lint
const measure = (page) => page.evaluate(() => {
  const de = document.documentElement, cw = de.clientWidth;
  const clipped = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a); if (cs.position === 'fixed') return true;
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return true; } return false; };
  const cul = [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > cw + 1 && !clipped(e); })
    .filter(e => !([...e.querySelectorAll('*')].some(c => { const r = c.getBoundingClientRect(); return r.right > cw + 1 && !clipped(c); })))
    .slice(0, 3).map(e => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)} R${Math.round(e.getBoundingClientRect().right)} "${(e.textContent || '').trim().slice(0, 25)}"`);
  return { sW: de.scrollWidth, cW: cw, scale: +visualViewport.scale.toFixed(2), culprit: cul };
});
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); page.setDefaultTimeout(60000);
    for (const acc of accs) {
      const row = { acc, w };
      try {
        await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 90000 });
        await page.waitForTimeout(800);
        row.load = await measure(page);
        const btns = page.locator('div.relative.inline-block button');
        row.linkMenus = await btns.count();
        row.menus = [];
        for (let i = 0; i < Math.min(row.linkMenus, 3); i++) {
          await btns.nth(i).tap({ timeout: 5000 }).catch(e => row.menus.push({ i, tapFailed: String(e).slice(0, 80) }));
          await page.waitForTimeout(350);
          row.menus.push({ i, ...(await measure(page)) });
          await page.screenshot({ path: `shots/seq2-${acc}-${w}-menu${i}.png` });
          await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        }
        await page.screenshot({ path: `shots/seq2-${acc}-${w}-load.png` });
      } catch (e) { row.err = String(e).slice(0, 200); }
      console.log(JSON.stringify(row));
    }
    await ctx.close();
  }
  await b.close();
})();
