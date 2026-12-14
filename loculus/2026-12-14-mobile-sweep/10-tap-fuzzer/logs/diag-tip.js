const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [name, dev] of [['390', devices['iPhone 13']], ['412', devices['Pixel 7']]]) {
    const p = await (await b.newContext({ ...dev })).newPage();
    await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 90000 });
    await p.waitForSelector('[data-tooltip-id]', { timeout: 20000 }).catch(() => {});
    const r = await p.evaluate(() => ({
      tipAll: document.querySelectorAll('[data-tooltip-id]').length,
      scrollers: [...document.querySelectorAll('body *')].filter(el => { const cs = getComputedStyle(el); return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2; }).length,
      tipVisible: [...document.querySelectorAll('[data-tooltip-id]')].filter(e => e.getBoundingClientRect().width > 0).length,
      clientW: document.documentElement.clientWidth }));
    console.log(name, JSON.stringify(r));
    await p.context().close();
  }
  await b.close();
})();
