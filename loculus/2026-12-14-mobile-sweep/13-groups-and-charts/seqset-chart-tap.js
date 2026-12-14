// Tap a BarPlot canvas on a seqset page at 360/412, then rotate to landscape and back; report canvas widths and doc width.
const { chromium, devices } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  for (const [name, dev] of [['w360', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: devices['Pixel 7'].userAgent }], ['w412', { ...devices['Pixel 7'] }]]) {
    const ctx = await browser.newContext(dev); const page = await ctx.newPage(); page.setDefaultTimeout(15000);
    await page.goto(url, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
    const measure = () => page.evaluate(() => ({ cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, canvasW: [...document.querySelectorAll('canvas')].map((c) => Math.round(c.getBoundingClientRect().width)) }));
    const r = { load: await measure() };
    const c = page.locator('canvas').first(); await c.scrollIntoViewIfNeeded();
    const b = await c.boundingBox();
    try { await page.tap('canvas', { position: { x: b.width / 2, y: b.height / 2 }, timeout: 4000 }); r.tapped = true; } catch (e) { r.tapped = 'failed: ' + String(e).slice(0, 80); }
    await page.waitForTimeout(400); r.afterTap = await measure();
    await page.setViewportSize({ width: 740, height: 360 }); await page.waitForTimeout(1000); r.landscape = await measure();
    await page.setViewportSize({ width: dev.viewport ? dev.viewport.width : 412, height: dev.viewport ? dev.viewport.height : 915 }); await page.waitForTimeout(1000); r.back = await measure();
    console.log(name, JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
})();
