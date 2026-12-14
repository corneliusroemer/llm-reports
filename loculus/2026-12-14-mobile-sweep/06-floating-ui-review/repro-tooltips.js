// Repro: tap each data-tooltip-id anchor visible on https://pathoplexus.org/zika/search (search form only, not table).
// For each: does a react-tooltip open on tap (.react-tooltip__show), its rect, document width and visualViewport scale.
const { chromium, devices } = require('playwright');
const URL = 'https://pathoplexus.org/zika/search';
const configs = {
  pixel7: { ...devices['Pixel 7'] },
  iphone13: { ...devices['iPhone 13'] },
  small360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
(async () => {
  const b = await chromium.launch();
  for (const [name, cfg] of Object.entries(configs)) {
    const p = await (await b.newContext(cfg)).newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    const ids = await p.evaluate(() => {
      const seen = new Map();
      document.querySelectorAll('[data-tooltip-id]').forEach((el) => {
        if (el.closest('table')) return; // table cells are covered by the known table-tip bug
        const id = el.getAttribute('data-tooltip-id');
        const r = el.getBoundingClientRect();
        if (r.width > 0 && !seen.has(id)) seen.set(id, { id, x: Math.round(r.left), right: Math.round(r.right), y: Math.round(r.top + scrollY) });
      });
      return [...seen.values()];
    });
    console.log(name, 'anchors:', JSON.stringify(ids));
    for (const a of ids) {
      const el = p.locator(`[data-tooltip-id="${a.id}"]`).first();
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(300);
      const bb = await el.boundingBox();
      if (bb) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2).catch((e) => console.log('tap fail', a.id, e.message.split('\n')[0]));
      else console.log('no bbox', a.id);
      await p.waitForTimeout(500);
      const res = await p.evaluate((id) => {
        const t = [...document.querySelectorAll('.react-tooltip')].find((n) => n.id === id);
        const r = t && t.getBoundingClientRect();
        return { open: !!(t && t.classList.contains('react-tooltip__show')), rect: r ? { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) } : null,
          pos: t ? getComputedStyle(t).position : null, docScrollW: document.documentElement.scrollWidth, innerWidth, scale: +visualViewport.scale.toFixed(3) };
      }, a.id);
      console.log(name, a.id, JSON.stringify(res));
      if (res.open) await p.screenshot({ path: `shots/tooltip-${name}-${a.id.replace(/[^\w-]/g, '_')}.png` });
      await p.mouse.click(5, 5).catch(() => {});
      await p.waitForTimeout(300);
    }
    await p.context().close();
  }
  await b.close();
})();
