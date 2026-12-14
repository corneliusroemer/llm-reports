const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForSelector('[data-tooltip-id]', { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(300);
  console.log(JSON.stringify(await p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none'; };
    const scs = [...document.querySelectorAll('body *')].filter(el => { const cs = getComputedStyle(el); return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2; });
    return scs.map(s => ({ cls: [...s.classList].slice(0,3).join('.'), sw: s.scrollWidth, cw: s.clientWidth, triggers: [...s.querySelectorAll('[data-tooltip-id]')].filter(vis).length, all: s.querySelectorAll('[data-tooltip-id]').length }));
  })));
  await b.close();
})();
