// Finds the element widening /docs/concepts/metadataformat at 360px, excluding the off-canvas menu. Read-only.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/docs/concepts/metadataformat', { waitUntil: 'networkidle', timeout: 45000 });
  const r = await p.evaluate(() => {
    const rows = [];
    for (const el of document.querySelectorAll('main *, article *, body > div *')) {
      if (el.closest('.fixed.top-0.right-0')) continue;
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.right > 360.5) rows.push({ t: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 80), r: Math.round(b.right), w: Math.round(b.width), text: (el.textContent||'').trim().slice(0, 60), pre: el.closest('pre,table') ? 'in-pre/table' : '' });
    }
    return { scrollW: document.documentElement.scrollWidth, rows: rows.slice(0, 6) };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
