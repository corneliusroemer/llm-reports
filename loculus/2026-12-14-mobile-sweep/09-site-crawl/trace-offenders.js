// Targeted re-measure of the overflowing pages at 360px: prints the outermost offending elements.
const { chromium, devices } = require('playwright');
const urls = process.argv.slice(2);
const MEASURE = () => {
  const de = document.documentElement, iw = de.clientWidth;
  const over = [];
  for (const el of document.body.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right <= iw + 0.5) continue;
    over.push({ el, r, cs });
  }
  const set = new Set(over.map(o => o.el));
  const outer = over.filter(o => { for (let a = o.el.parentElement; a; a = a.parentElement) if (set.has(a)) return false; return true; });
  const clip = (el) => { for (let a = el.parentElement; a && a !== de; a = a.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) return a.tagName.toLowerCase() + '.' + String(a.className).split(' ').slice(0, 2).join('.'); return null; };
  return { clientWidth: iw, scrollWidth: de.scrollWidth, offenders: outer.slice(0, 6).map(({ el, r, cs }) => ({ tag: el.tagName.toLowerCase(), cls: String(el.className).split(' ').slice(0, 4).join('.'), id: el.id, text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), right: Math.round(r.right), pos: cs.position, clippedBy: clip(el) })) };
};
(async () => {
  const b = await chromium.launch();
  for (const u of urls) {
    const ctx = await b.newContext({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(u, { waitUntil: 'load', timeout: 45000 }).catch(() => {});
    await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(1000);
    console.log(JSON.stringify({ url: u, ...(await p.evaluate(MEASURE)) }));
    await ctx.close();
  }
  await b.close();
})();
