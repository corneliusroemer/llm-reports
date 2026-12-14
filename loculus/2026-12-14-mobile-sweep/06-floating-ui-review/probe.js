const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  for (const u of ['https://pathoplexus.org/zika/seq/PP_0081VV4.3', 'https://pathoplexus.org/zika/seq/PP_0081VV4']) {
    const r = await p.goto(u, { waitUntil: 'networkidle' });
    await p.waitForTimeout(2000);
    console.log(u, r.status(), p.url(), (await p.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n+/g,' | '));
  }
  await b.close();
})();
