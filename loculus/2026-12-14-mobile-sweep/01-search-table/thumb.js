// Touch-drag the custom scrollbar thumb (pinned) and swipe the table body; report scrollLeft changes.
const { chromium, devices } = require('playwright');
const [url, devKey] = process.argv.slice(2);
const DEV = { 'pixel7': devices['Pixel 7'], 'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } }[devKey];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...DEV })).newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  await p.waitForTimeout(500);
  const cdp = await p.context().newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const scrollLeft = () => p.evaluate(() => document.querySelector('.overflow-x-scroll').scrollLeft);
  const bar = await p.evaluate(() => { const bar = document.querySelector('div[style*="position: fixed"][style*="bottom: 3px"]'); const r = bar.firstElementChild.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
  console.log('thumb rect', JSON.stringify(bar));
  console.log('scrollLeft before', await scrollLeft());
  // touch drag on thumb to the right
  await touch('touchStart', bar.x, bar.y);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', bar.x + i * 12, bar.y); await p.waitForTimeout(30); }
  await touch('touchEnd', 0, 0);
  await p.waitForTimeout(300);
  console.log('scrollLeft after thumb touch-drag', await scrollLeft());
  // swipe over table body (non-thumb), right-to-left
  const body = await p.evaluate(() => { const r = document.querySelector('.overflow-x-scroll').getBoundingClientRect(); return { x: r.left + r.width * 0.7, y: r.top + 150 }; });
  await touch('touchStart', body.x, body.y);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', body.x - i * 15, body.y); await p.waitForTimeout(30); }
  await touch('touchEnd', 0, 0);
  await p.waitForTimeout(600);
  console.log('scrollLeft after body swipe', await scrollLeft());
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
