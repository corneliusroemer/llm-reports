const { open, docState, dialogState } = require('./lib.js');
const dev = process.argv[2] || 'pixel412';
const org = process.argv[3] || 'zika';
(async () => {
  const { browser, page } = await open(dev);
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  console.log('base', JSON.stringify(await docState(page)));
  await page.getByRole('button', { name: 'Download all entries' }).first().tap();
  await page.waitForTimeout(600);
  console.log('dl open', JSON.stringify(await docState(page)));
  console.log(JSON.stringify(await dialogState(page), null, 1));
  await page.screenshot({ path: `shots/${dev}-${org}-download.png` });
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
