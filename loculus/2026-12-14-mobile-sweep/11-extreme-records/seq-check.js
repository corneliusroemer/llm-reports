// Usage: node seq-check.js  (run from this dir). Measures /seq/<acc> pages at 360 and 390px.
// Overflow is judged by documentElement.scrollWidth vs clientWidth and visualViewport.scale
// (NOT innerWidth: under isMobile emulation innerWidth grows with overflowing content).
const { chromium } = require('playwright');
const ACCS = ['PP_007G8CX.1','PP_0031VY3.1','PP_000ZG0K.1','PP_000QKSF.4','PP_007FP7U.1','PP_000WMMB.1','PP_001591C.1','PP_0081VV4.3'];
const VIEWS = { w360: { width: 360, height: 740 }, w390: { width: 390, height: 844 } };
const state = (page) => page.evaluate(() => {
  const de = document.documentElement;
  const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > de.clientWidth + 1; })
    .slice(0, 4).map(e => `${e.tagName.toLowerCase()}.${String(e.className).slice(0,60)} R${Math.round(e.getBoundingClientRect().right)} txt="${(e.textContent||'').trim().slice(0,30)}"`);
  return { scrollW: de.scrollWidth, clientW: de.clientWidth, scale: +visualViewport.scale.toFixed(2), wide };
});
(async () => {
  const b = await chromium.launch();
  const out = [];
  for (const [vn, vp] of Object.entries(VIEWS)) {
    const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    for (const acc of ACCS) {
      const row = { acc, view: vn };
      const menus = await 0;
      try {
        await page.goto(`https://pathoplexus.org/seq/${acc}`, { waitUntil: 'networkidle', timeout: 60000 });
        row.load = await state(page);
        // open the first "▼" menu if present
        const btn = page.locator('div.relative.inline-block button').first();
        if (await btn.count()) {
          await btn.tap().catch(e => row.tapErr = String(e).slice(0,120));
          await page.waitForTimeout(400);
          row.menuOpen = await state(page);
          await page.screenshot({ path: `shots/${acc}-${vn}-menu.png` });
          await page.keyboard.press('Escape');
        } else row.menuOpen = 'no link-menu button';
        await page.screenshot({ path: `shots/${acc}-${vn}-load.png`, fullPage: false });
      } catch (e) { row.err = String(e).slice(0, 200); }
      out.push(row); console.log(JSON.stringify(row));
    }
    await ctx.close();
  }
  await b.close();
})();
