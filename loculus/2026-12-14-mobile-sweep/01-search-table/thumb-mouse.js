// Control: mouse-drag the pinned thumb in a desktop context; should change scrollLeft if the handler works.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  await p.waitForTimeout(500);
  const bar = await p.evaluate(() => { const bar = document.querySelector('div[style*="position: fixed"][style*="bottom: 3px"]'); if (!bar) return null; const r = bar.firstElementChild.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  console.log('pinned bar on desktop:', JSON.stringify(bar));
  if (bar) {
    await p.mouse.move(bar.x, bar.y); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(bar.x + i * 12, bar.y); await p.waitForTimeout(20); }
    await p.mouse.up();
    console.log('scrollLeft after mouse thumb drag', await p.evaluate(() => document.querySelector('.overflow-x-scroll').scrollLeft));
  }
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
