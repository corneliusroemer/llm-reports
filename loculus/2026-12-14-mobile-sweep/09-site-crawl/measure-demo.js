// Same page, two measurements. Shows why innerWidth hides overflow under isMobile emulation.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const html = '<html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0"><div style="width:600px;height:20px;background:red">wide</div></body></html>';
  const cases = {
    'isMobile:true  (phone emulation)': { userAgent: devices['Pixel 7'].userAgent, viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    'isMobile:false (desktop-style)': { userAgent: devices['Pixel 7'].userAgent, viewport: { width: 390, height: 800 }, isMobile: false, deviceScaleFactor: 2 },
  };
  for (const [name, opt] of Object.entries(cases)) {
    const ctx = await b.newContext(opt);
    const p = await ctx.newPage();
    await p.setContent(html);
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => ({ innerWidth: innerWidth, clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, visualScale: +visualViewport.scale.toFixed(3) }));
    console.log(name.padEnd(34), JSON.stringify(m), '| innerWidth-based overflow:', m.scrollWidth - m.innerWidth, '| clientWidth-based overflow:', m.scrollWidth - m.clientWidth);
    await ctx.close();
  }
  await b.close();
})();
