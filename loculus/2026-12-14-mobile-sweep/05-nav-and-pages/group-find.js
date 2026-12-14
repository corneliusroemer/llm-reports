const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/seq/PP_0081VV4.3', { waitUntil: 'networkidle', timeout: 60000 });
  console.log('url', p.url(), 'title', await p.title());
  const t = await p.evaluate(() => document.body.innerText.slice(0, 400));
  console.log(t.replace(/\n+/g, ' / '));
  const hrefs = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => a.getAttribute('href')).filter(h => h && h.includes('group')));
  console.log('group links', hrefs.slice(0, 5));
  await b.close();
})();
