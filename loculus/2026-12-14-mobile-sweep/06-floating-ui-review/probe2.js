const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => ({ tooltipsInDom: document.querySelectorAll('.react-tooltip').length, anchors: document.querySelectorAll('[data-tooltip-id]').length,
    scripts: [...document.scripts].filter(s => /react|chunk/.test(s.src)).length,
    hasTooltipAnchorsText: [...document.querySelectorAll('[data-tooltip-id]')].map(e => e.getAttribute('data-tooltip-id')).slice(0, 8) })));
  await b.close();
})();
