const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  const cell = p.locator('td [data-tooltip-id="table-tip"]').first();
  await cell.scrollIntoViewIfNeeded(); await cell.tap(); await p.waitForTimeout(400);
  await p.locator('.overflow-x-scroll').first().evaluate(el => { el.scrollLeft = 0; });
  await p.waitForTimeout(400);
  const s = () => p.evaluate(() => ({ docW: document.documentElement.scrollWidth, scale: visualViewport.scale,
     tipRight: Math.round(document.querySelector('#table-tip').getBoundingClientRect().right),
     anchorLeft: Math.round(document.querySelector('td [data-tooltip-id="table-tip"]').getBoundingClientRect().left) }));
  console.log('absolute (prod):', await s());
  await p.evaluate(() => { const t = document.querySelector('#table-tip'); const r = t.getBoundingClientRect();
    t.style.position = 'fixed'; t.style.left = r.left + 'px'; t.style.top = r.top + 'px'; });
  await p.setViewportSize({ width: 412, height: 839 }); await p.waitForTimeout(400);
  console.log('same box as position:fixed:', await s());
  await b.close();
})();
