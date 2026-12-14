const { chromium, devices } = require('playwright');
const [url, out] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  await p.getByRole('button', { name: 'Customize columns' }).tap();
  await p.waitForTimeout(700);
  console.log(JSON.stringify(await p.evaluate(() => {
    const spacer = document.querySelector('.min-w-\\[1000px\\]');
    const panel = spacer && spacer.parentElement;
    const rr = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.width)]; };
    const cs = getComputedStyle(panel);
    return { spacer: spacer ? rr(spacer) : null, panelTag: panel.tagName, panelClass: panel.className.slice(0,80), panel: rr(panel), panelWidthCss: cs.width, panelOverflow: cs.overflowX, panelMaxW: cs.maxWidth, innerW: innerWidth, docScrollW: document.documentElement.scrollWidth };
  })));
  await p.screenshot({ path: out });
  await b.close();
})();
