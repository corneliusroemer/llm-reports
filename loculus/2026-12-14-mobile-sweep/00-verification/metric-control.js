// Shows which overflow metric works in Chromium mobile emulation:
// load-time overflow widens innerWidth to the content (scale stays 1), so scrollWidth vs innerWidth
// reads "no overflow"; scrollWidth vs documentElement.clientWidth catches it.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const width of [600, 420]) {
    const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 800 } });
    const p = await ctx.newPage();
    await p.setContent(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div style="width:${width}px;background:red">wide</div></body></html>`);
    await p.waitForTimeout(300);
    console.log('static', width, JSON.stringify(await p.evaluate(() => ({ iw: innerWidth, cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, scale: visualViewport.scale }))));
    await p.setContent(`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><p>x</p></body></html>`);
    await p.waitForTimeout(300);
    await p.evaluate((w) => { const d = document.createElement('div'); d.style.cssText = `width:${w}px;height:10px;background:red`; document.body.appendChild(d); }, width);
    await p.waitForTimeout(300);
    console.log('dynamic', width, JSON.stringify(await p.evaluate(() => ({ iw: innerWidth, cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, scale: visualViewport.scale }))));
    await ctx.close();
  }
  await b.close();
})();
