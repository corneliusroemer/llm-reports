const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  const m = (label) => p.evaluate((label) => {
    const t = document.querySelector('#table-tip'); const r = t && t.getBoundingClientRect();
    return { label, innerWidth: innerWidth, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale,
      tip: t ? { left: Math.round(r.left), right: Math.round(r.right), pos: getComputedStyle(t).position, offsetParent: t.offsetParent && t.offsetParent.className } : null };
  }, label);
  console.log(await m('loaded'));
  const scroller = p.locator('.overflow-x-scroll').first();
  // find a truncated cell
  const idx = await p.evaluate(() => { const els=[...document.querySelectorAll('td [data-tooltip-id="table-tip"]')]; return els.length; });
  console.log('truncated cells', idx);
  const cell = p.locator('td [data-tooltip-id="table-tip"]').first();
  console.log('cell text', (await cell.textContent()).slice(0,60));
  await cell.scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'a-before-tap.png' });
  await cell.tap();
  await p.waitForTimeout(500);
  console.log(await m('after tap'));
  await p.screenshot({ path: 'b-after-tap.png' });
  // scroll the table back to the left (as a horizontal swipe would)
  for (const x of [300, 0]) {
    await scroller.evaluate((el, x) => { el.scrollLeft = x; }, x);
    await p.waitForTimeout(400);
    console.log(await m('scrollLeft=' + x));
  }
  await p.screenshot({ path: 'c-after-scroll.png' });
  await b.close();
})();
