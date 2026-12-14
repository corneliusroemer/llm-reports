// Positive control: the measurement must detect a known overflow.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 800 } });
  const p = await ctx.newPage();
  await p.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body><div style="width:600px;background:red">wide</div><p>x</p></body></html>');
  const m = await p.evaluate(() => ({ iw: innerWidth, sw: document.documentElement.scrollWidth, scale: visualViewport.scale }));
  console.log('control', JSON.stringify(m));
  await b.close();
})();
