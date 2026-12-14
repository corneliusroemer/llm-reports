const { chromium, devices } = require('playwright');
const [url, devKey, out] = process.argv.slice(2);
const DEV = { 'pixel7': devices['Pixel 7'], 'small360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } }[devKey];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...DEV })).newPage();
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  const btn = p.getByRole('button', { name: /Tools/ });
  await btn.tap();
  await p.waitForTimeout(500);
  console.log(JSON.stringify(await p.evaluate(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    const menu = document.querySelector('[role=menu]');
    return { innerW: innerWidth, docScrollW: document.documentElement.scrollWidth, menu: menu && r(menu), items: items.map(i => ({ t: i.textContent.trim().slice(0, 40), rect: r(i) })) };
  })));
  await p.screenshot({ path: `${out}-tools.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  console.log('menus open after Escape:', await p.locator('[role=menu]').count());
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
