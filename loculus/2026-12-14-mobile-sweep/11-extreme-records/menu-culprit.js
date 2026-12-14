// Usage: node menu-culprit.js ACC [ACC...]  -> at 360 and 390, open each link-menu, report the element(s) past clientWidth
// excluding the off-canvas hamburger drawer, plus the link text the menu belongs to.
const { chromium } = require('playwright');
(async () => {
  const accs = process.argv.slice(2);
  const b = await chromium.launch();
  for (const w of [360, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    for (const acc of accs) {
      await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 60000 });
      const btns = await page.locator('div.relative.inline-block button').count();
      if (!btns) { console.log(JSON.stringify({ acc, w, linkMenus: 0 })); continue; }
      const label = await page.locator('div.relative.inline-block button').first().evaluate(b => b.closest('div.inline-flex').querySelector('a').textContent.trim());
      await page.locator('div.relative.inline-block button').first().tap();
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const de = document.documentElement;
        const items = [...document.querySelectorAll('[id^="headlessui-menu-items"], div.absolute.left-0.w-48')].map(e => { const q = e.getBoundingClientRect(); return { cls: String(e.className).slice(0,50), L: Math.round(q.left), R: Math.round(q.right) }; });
        return { scrollW: de.scrollWidth, clientW: de.clientWidth, scale: +visualViewport.scale.toFixed(2), items };
      });
      console.log(JSON.stringify({ acc, w, linkLabel: label, linkMenus: btns, ...r }));
      await page.keyboard.press('Escape');
    }
    await ctx.close();
  }
  await b.close();
})();
