// Crawl the live pathoplexus.org docs/about/news/policy pages (read-only GETs of links only).
// Collects every same-origin link from the landing page, then recursively from pages under
// /docs /about /news /policy /governance /faq etc. Writes data/pages.json.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const here = __dirname;
const ORIGIN = 'https://pathoplexus.org';
const SEEDS = ['/', '/docs/', '/about/', '/news/', '/about/faq', '/about/governance'];
const PREFIX = /^\/(docs|about|news|policy|governance|faq|contact|api-documentation|loculus-info|privacy|legal|terms)/;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 800 } });
  const seen = new Map(); // path -> {from, links}
  const queue = [...SEEDS];
  const linkOf = (href) => { try { const u = new URL(href, ORIGIN); if (u.origin !== ORIGIN) return null; return u.pathname.replace(/\/$/, '') || '/'; } catch { return null; } };
  while (queue.length) {
    const p = queue.shift();
    const key = p.replace(/\/$/, '') || '/';
    if (seen.has(key)) continue;
    const page = await ctx.newPage();
    const rec = { path: key, status: null, links: [], navLinks: [] };
    try {
      const r = await page.goto(ORIGIN + key, { waitUntil: 'networkidle', timeout: 60000 });
      rec.status = r ? r.status() : null;
      const info = await page.evaluate(() => ({
        all: [...document.querySelectorAll('a[href]')].map(a => ({ href: a.getAttribute('href'), text: a.innerText.trim().slice(0, 60), where: a.closest('footer') ? 'footer' : a.closest('nav') ? 'nav' : 'body' })),
      }));
      rec.links = info.all.map(l => ({ ...l, path: linkOf(l.href) })).filter(l => l.path);
      rec.navLinks = rec.links.filter(l => l.where !== 'body').map(l => l.path);
    } catch (e) { rec.error = String(e).slice(0, 200); }
    await page.close();
    seen.set(key, rec);
    for (const l of rec.links) {
      if (PREFIX.test(l.path) && !seen.has(l.path)) queue.push(l.path);
      if (PREFIX.test(l.path) && !seen.has(l.path)) { /* queued */ }
    }
  }
  await browser.close();
  const out = [...seen.values()].map(r => ({ path: r.path, status: r.status, error: r.error || null, nav: [...new Set(r.navLinks)] }));
  fs.writeFileSync(path.join(here, 'data', 'pages.json'), JSON.stringify(out, null, 1));
  console.log(out.length, 'pages visited');
  for (const r of out) console.log(r.status, r.path, r.error ? 'ERR ' + r.error : '');
})();
