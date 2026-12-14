const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 60000 });
  console.log(await p.title());
  console.log(await p.evaluate(() => ({ w: innerWidth, sw: document.documentElement.scrollWidth, scale: visualViewport.scale,
    buttons: [...document.querySelectorAll('button, a')].map(e => e.textContent.trim().slice(0,40)).filter(Boolean).slice(0,80) })));
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
