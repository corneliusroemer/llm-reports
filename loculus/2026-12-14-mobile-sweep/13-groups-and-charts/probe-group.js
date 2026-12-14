// Find which non-fixed elements set documentElement.scrollWidth, and chart-card sizing at several widths.
const { chromium, devices } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const sizes = [[360,740],[390,844],[412,915],[740,360],[900,800],[1280,900]];
  for (const [w,h] of sizes) {
    const ctx = await browser.newContext({ viewport:{width:w,height:h}, isMobile: w<800, hasTouch: w<800, deviceScaleFactor: 2, userAgent: w<800?devices['Pixel 7'].userAgent:undefined });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    const r = await page.evaluate(() => {
      const culprits = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.fixed')) continue;
        const b = el.getBoundingClientRect();
        if (b.width && b.right > document.documentElement.clientWidth + 0.5) culprits.push([el.tagName.toLowerCase(), (typeof el.className==='string'?el.className:'').slice(0,70), Math.round(b.left), Math.round(b.right)]);
      }
      const card = document.querySelector('canvas')?.closest('div[class*="px-10"]');
      const cb = card?.getBoundingClientRect();
      const parent = card?.parentElement?.getBoundingClientRect();
      const c = document.querySelector('canvas')?.getBoundingClientRect();
      return { innerW: innerWidth, clientW: document.documentElement.clientWidth, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale,
        card: cb && [Math.round(cb.left), Math.round(cb.right), Math.round(cb.width)], cardParent: parent && Math.round(parent.width), canvasCss: c && [Math.round(c.left), Math.round(c.right), Math.round(c.width), Math.round(c.height)],
        culprits: culprits.slice(0,6) };
    });
    console.log(w, JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
})();
