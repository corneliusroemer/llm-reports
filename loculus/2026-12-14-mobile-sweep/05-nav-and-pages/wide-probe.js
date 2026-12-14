// Finds elements widening a page at a given width, excluding the off-canvas menu. Usage: node wide-probe.js <path> <width>. Read-only.
const { chromium } = require('playwright');
(async () => {
  const [path, wStr] = [process.argv[2], process.argv[3] || '360'];
  const w = Number(wStr);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(500);
  const r = await p.evaluate((w) => {
    const rows = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.fixed.top-0.right-0')) continue;
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.right > w + 0.5) {
        let a = el.parentElement, clipped = false;
        while (a && a !== document.body) { const cs = getComputedStyle(a); if (/(hidden|auto|scroll|clip)/.test(cs.overflowX) && a.getBoundingClientRect().right <= w + 0.5) { clipped = true; break; } a = a.parentElement; }
        if (!clipped) rows.push({ t: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 70), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), text: (el.textContent || '').trim().slice(0, 50) });
      }
    }
    return { scrollW: document.documentElement.scrollWidth, width: w, n: rows.length, rows: rows.slice(0, 8) };
  }, w);
  console.log(JSON.stringify(r, null, 1));
  await p.screenshot({ path: `${__dirname}/wide-${path.replace(/[^a-z0-9]+/gi, '_')}-${w}.png` });
  await b.close();
})();
