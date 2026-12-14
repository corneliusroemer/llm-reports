// Usage: node modal.js <url> <deviceKey> <outPrefix>
const { chromium, devices } = require('playwright');
const [url, devKey, out] = process.argv.slice(2);
const DEV = {
  'pixel7': devices['Pixel 7'],
  'iphone13': devices['iPhone 13'],
  'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
}[devKey];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...DEV })).newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  const geom = () => p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    const panel = document.querySelector('[role=dialog] > div > div, [role=dialog] div.relative.transform, [role=dialog] [class*="rounded-2xl"]');
    const close = [...document.querySelectorAll('[role=dialog] button')].find(b => b.querySelector('.sr-only') && b.textContent.trim() === 'Close');
    const cbtn = document.querySelector('[data-testid="field-selector-close-button"]');
    const vis = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; };
    return { innerW: innerWidth, docScrollW: document.documentElement.scrollWidth, panel: r(panel), panelScrollW: panel && panel.scrollWidth,
      xButton: r(close), xButtonInViewport: vis(close), bottomCloseBtn: r(cbtn), bottomCloseInViewport: vis(cbtn) };
  });
  await p.getByRole('button', { name: 'Customize columns' }).tap();
  await p.waitForTimeout(700);
  console.log(JSON.stringify(await geom()));
  await p.screenshot({ path: `${out}-customize.png` });
  // try to scroll the dialog horizontally left
  const sc = await p.evaluate(() => { const o = [...document.querySelectorAll('div')].find(d => getComputedStyle(d).overflowY === 'auto' && d.className.includes('fixed')) ; return o ? { sw: o.scrollWidth, cw: o.clientWidth } : null; });
  console.log('dialog scroller', JSON.stringify(sc));
  // try tapping Close via visible X if any; else Escape
  const closed = await p.getByTestId('field-selector-close-button').count();
  console.log('bottom close button in DOM:', closed);
  try { await p.getByTestId('field-selector-close-button').tap({ timeout: 3000 }); console.log('bottom Close tap: ok'); }
  catch (e) { console.log('bottom Close tap FAILED:', e.message.split('\n')[0]); }
  await p.waitForTimeout(500);
  console.log('dialog still open after tap:', await p.locator('[role=dialog]').count());
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
