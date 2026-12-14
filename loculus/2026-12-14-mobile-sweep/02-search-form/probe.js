const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  for (const org of ['zika','mpox','cchf']) {
    await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
    const info = await p.evaluate(() => ({
      url: location.href, title: document.title,
      btns: [...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean).slice(0,15),
      inputs: [...document.querySelectorAll('input,select,textarea')].length,
      docW: document.documentElement.scrollWidth, innerW: innerWidth, scale: visualViewport.scale,
    }));
    console.log(org, JSON.stringify(info));
  }
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
