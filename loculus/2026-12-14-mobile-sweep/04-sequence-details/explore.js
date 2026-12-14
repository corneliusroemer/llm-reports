const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const url = process.argv[2];
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => {
    const iw = innerWidth;
    const over = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > iw + 1) over.push({ tag: el.tagName, cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().slice(0, 80), right: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 50) });
    }
    const btns = [...document.querySelectorAll('button,[role=tab],a')].map(b => (b.textContent||'').trim().replace(/\s+/g,' ').slice(0,60)).filter(t => t).slice(0, 80);
    return { iw, docW: document.documentElement.scrollWidth, scale: visualViewport.scale, over: over.slice(0, 15), overCount: over.length, btns };
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
