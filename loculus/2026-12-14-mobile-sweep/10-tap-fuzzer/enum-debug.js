const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  const out = await p.evaluate(() => {
    const sel = 'button, [role=button], summary, [aria-haspopup], [aria-expanded], [data-tooltip-id], [role=tab], [role=switch], [role=checkbox], [role=combobox], label, input[type=checkbox], input[type=radio], [onclick], [style*="cursor: pointer"], [class*="cursor-pointer"], a:not([href]), a[href="#"], svg[aria-label], span[title]';
    const c = {};
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      const k = el.tagName.toLowerCase() + ' ' + (el.matches('[class*="cursor-pointer"]') ? 'CP ' : '') + (el.matches('[data-tooltip-id]') ? 'TIP ' : '') + (el.matches('label')?'LBL ':'');
      c[k] = (c[k] || 0) + 1;
    }
    return c;
  });
  console.log(out);
  await b.close();
})();
