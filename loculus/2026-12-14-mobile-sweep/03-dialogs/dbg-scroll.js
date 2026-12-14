const { open, docState } = require('./lib.js');
const dev = process.argv[2] || 'pixel412';
const org = process.argv[3] || 'zika';
(async () => {
  const { browser, page } = await open(dev);
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(500);
  console.log('before open', JSON.stringify(await docState(page)));
  await page.getByRole('button', { name: /^Download (all entries|\d)/ }).first().tap();
  for (const t of [50, 300, 1000]) { await page.waitForTimeout(t); console.log('after open +', t, JSON.stringify(await docState(page))); }
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(500);
  console.log('after wheel', JSON.stringify(await docState(page)));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
