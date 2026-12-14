// Usage: node interact.js <url> <deviceKey> <outPrefix>
const { chromium, devices } = require('playwright');
const [url, devKey, out] = process.argv.slice(2);
const DEV = {
  'pixel7': devices['Pixel 7'],
  'iphone13': devices['iPhone 13'],
  'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
}[devKey];
const log = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...DEV });
  const p = await ctx.newPage();
  const popups = [];
  p.on('popup', (pp) => popups.push(pp.url()));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  const snap = (label) => p.evaluate((label) => ({ label, innerW: innerWidth, docScrollW: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(2), url: location.pathname + location.search.slice(0, 120), dialogs: document.querySelectorAll('[role=dialog]').length, rows: document.querySelectorAll('[data-testid="sequence-row"]').length }), label);
  log(JSON.stringify(await snap('start')));
  // 1. checkbox tap
  const cbTd = p.locator('tbody tr').first().locator('td').first();
  await cbTd.tap();
  await p.waitForTimeout(300);
  log(JSON.stringify(await p.evaluate(() => ({ checked: [...document.querySelectorAll('tbody td input[type=checkbox]')].filter(i => i.checked).length, clearBtn: !!document.querySelector('button') && [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Clear selection') }))), 'after checkbox tap');
  await p.screenshot({ path: `${out}-checkbox.png` });
  // 2. header sort tap
  const sortTh = p.locator('thead th').nth(2);
  const before = await p.locator('tbody tr').first().textContent();
  await sortTh.tap();
  await p.waitForTimeout(800);
  const after = await p.locator('tbody tr').first().textContent();
  log(JSON.stringify({ sortHeader: (await sortTh.textContent()).trim(), firstRowChanged: before !== after, url: new URL(p.url()).search.slice(0, 160) }));
  // 3. row tap (non-checkbox cell)
  const rowCell = p.locator('tbody tr').nth(3).locator('td').nth(3);
  await rowCell.tap();
  await p.waitForTimeout(1200);
  log(JSON.stringify({ afterRowTap: p.url(), popups, dialogs: await p.locator('[role=dialog]').count() }));
  await p.screenshot({ path: `${out}-rowtap.png` });
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
