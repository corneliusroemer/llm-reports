const { open, state, BASE, IPHONE_UA } = require('./lib.js');
(async () => {
  const { browser, page } = await open({ w: 320, h: 568, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA });
  await page.goto(BASE + '/zika/search', { waitUntil: 'networkidle' });
  console.log(JSON.stringify(await state(page), null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
