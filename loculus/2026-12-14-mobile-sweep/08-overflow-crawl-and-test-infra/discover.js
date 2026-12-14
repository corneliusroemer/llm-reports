const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const out = {};
  for (const site of ['https://pathoplexus.org', 'https://main.loculus.org']) {
    const ctx = await b.newContext({ ...devices['Pixel 7'] });
    const p = await ctx.newPage();
    await p.goto(site + '/', { waitUntil: 'networkidle' });
    const links = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))]);
    out[site] = links;
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
