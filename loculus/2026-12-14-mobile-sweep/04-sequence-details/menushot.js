const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto('https://pathoplexus.org/seq/PP_0081VV4.3', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const before = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, visualViewport.scale]);
  await p.locator('button[aria-haspopup=menu]').first().tap();
  await p.waitForTimeout(600);
  const open = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, visualViewport.scale]);
  await p.screenshot({ path: __dirname + '/shots/pixel7-zika1-insdc-menu-open.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const after = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, visualViewport.scale]);
  console.log(JSON.stringify({ before, open, after }));
  await b.close();
})();
