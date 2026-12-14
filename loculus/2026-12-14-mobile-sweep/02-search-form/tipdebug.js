const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 90000 });
  await p.getByRole('button', { name: 'Modify search query' }).tap(); await p.waitForTimeout(600);
  const loc = p.locator('.offCanvasTransform [data-tooltip-id]').nth(1);
  await loc.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
  const bb = await loc.boundingBox(); console.log('bb', bb);
  const hit = await p.evaluate(([x,y]) => { const e = document.elementFromPoint(x,y); return e && (e.tagName + ' ' + e.className.toString().slice(0,80) + ' tip=' + e.getAttribute('data-tooltip-id')); }, [bb.x+bb.width/2, bb.y+bb.height/2]);
  console.log('hit at center', hit);
  await loc.tap(); await p.waitForTimeout(800);
  console.log('tooltips now', await p.evaluate(() => [...document.querySelectorAll('[role=tooltip], .react-tooltip, [class*=tooltip]')].map(e => e.id + ' ' + e.getBoundingClientRect().left + ',' + e.getBoundingClientRect().right + ' ' + e.textContent.slice(0,40)).slice(0,6)));
  await p.screenshot({ path: '/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/02-search-form/debug-strict-tip.png' });
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
