// Test: does making the chart card full-width (w-full on the card) let the chart fill it at every width, without page overflow?
// Injected via addStyleTag in the page only; nothing is changed on the server.
const { chromium, devices } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  for (const [w,h] of [[360,740],[412,915],[740,360],[1280,900]]) {
    const ctx = await browser.newContext({ viewport:{width:w,height:h}, isMobile: w<800, hasTouch: w<800, deviceScaleFactor: 2, userAgent: w<800?devices['Pixel 7'].userAgent:undefined });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const sel = 'canvas';
    await page.evaluate(() => {
      const card = document.querySelector('canvas').closest('div[class*="px-10"]');
      card.style.width = '100%';
      card.style.boxSizing = 'border-box';
    });
    await page.waitForTimeout(1000);
    const r = await page.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(); const card=document.querySelector('canvas').closest('div[class*="px-10"]').getBoundingClientRect(); return { innerW: innerWidth, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale, cardW: Math.round(card.width), canvasW: Math.round(c.width) }; });
    console.log(w, JSON.stringify(r));
    if (w===360) await page.screenshot({ path: 'shots/fix-hyp-360.png', fullPage: false, clip: undefined });
    await ctx.close();
  }
  await browser.close();
})();
