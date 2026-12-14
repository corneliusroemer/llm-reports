const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/', { waitUntil: 'networkidle' });
  const links = await p.evaluate(() => [...document.querySelectorAll('a')].map(a => [a.textContent.trim().slice(0,40), a.getAttribute('href')]).filter(x=>x[1]));
  console.log(JSON.stringify(links, null, 0));
  console.log('buttons', await p.evaluate(() => [...document.querySelectorAll('button')].map(b=>[b.getAttribute('aria-label'), b.textContent.trim().slice(0,30)])));
  await b.close();
})();
