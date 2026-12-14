// Overflow crawler: loads each URL at 3 mobile widths (Chromium, Pixel 7 UA),
// records document scroll width vs innerWidth and the outermost elements that
// extend past the right edge. No clicks; only load, wait, scroll-to-bottom, measure.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const here = __dirname;
const urls = JSON.parse(fs.readFileSync(path.join(here, 'urls.json'), 'utf8'));
const widths = [360, 390, 412];
const outFile = path.join(here, 'data', 'results.jsonl');
const shotDir = path.join(here, 'shots');
fs.writeFileSync(outFile, '');

const MEASURE = () => {
  const iw = window.innerWidth;
  const de = document.documentElement;
  const clipped = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return a.tagName + '.' + (a.className && a.className.baseVal === undefined ? String(a.className).split(' ').slice(0,3).join('.') : '');
    }
    return null;
  };
  const over = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right <= iw + 0.5) continue;
    over.push({ el, r });
  }
  // outermost: drop any whose ancestor is also in the set
  const set = new Set(over.map(o => o.el));
  const outer = over.filter(o => { for (let a = o.el.parentElement; a; a = a.parentElement) if (set.has(a)) return false; return true; });
  const cls = (el) => (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 4).join('.');
  return {
    innerWidth: iw,
    clientWidth: de.clientWidth,
    scrollWidth: de.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    visualScale: window.visualViewport ? +window.visualViewport.scale.toFixed(3) : null,
    overflowPx: de.scrollWidth - iw,
    overflowingCount: over.length,
    offenders: outer.slice(0, 12).map(({ el, r }) => ({
      tag: el.tagName.toLowerCase(),
      id: el.id || null,
      cls: cls(el).slice(0, 160),
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width),
      position: getComputedStyle(el).position,
      inClippingAncestor: clipped(el),
      hidden: getComputedStyle(el).visibility === 'hidden' || getComputedStyle(el).display === 'none',
    })),
  };
};

async function run(url, width) {
  const dev = devices['Pixel 7'];
  const ctx = await browser.newContext({ ...dev, viewport: { width, height: 800 } });
  const page = await ctx.newPage();
  const rec = { url, width, status: null, finalUrl: null, error: null };
  try {
    const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(e => { rec.error = String(e).slice(0, 200); return null; });
    rec.status = resp ? resp.status() : null;
    rec.finalUrl = page.url();
    await page.waitForTimeout(800);
    Object.assign(rec, await page.evaluate(MEASURE));
    // scroll to bottom and back: lazy content may widen the page only after that
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    rec.afterScroll = await page.evaluate(MEASURE).then(m => ({ scrollWidth: m.scrollWidth, overflowPx: m.overflowPx, visualScale: m.visualScale }));
    await page.evaluate(() => window.scrollTo(0, 0));
    if (rec.overflowPx > 0 || rec.afterScroll.overflowPx > 0) {
      const name = url.replace(/^https?:\/\//, '').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 80) + '_w' + width + '.png';
      await page.screenshot({ path: path.join(shotDir, name), fullPage: false });
      rec.screenshot = 'shots/' + name;
    }
  } catch (e) { rec.error = String(e).slice(0, 300); }
  await ctx.close();
  fs.appendFileSync(outFile, JSON.stringify(rec) + '\n');
  return rec;
}

let browser;
(async () => {
  browser = await chromium.launch();
  const jobs = [];
  for (const u of urls) for (const w of widths) jobs.push([u, w]);
  const CONC = 4;
  let i = 0;
  const workers = Array.from({ length: CONC }, async () => {
    while (i < jobs.length) {
      const [u, w] = jobs[i++];
      const r = await run(u, w);
      console.log(`${i}/${jobs.length} w${w} ${u} scroll=${r.scrollWidth} inner=${r.innerWidth} scale=${r.visualScale} ${r.error ? 'ERR ' + r.error.slice(0,80) : ''}`);
    }
  });
  await Promise.all(workers);
  await browser.close();
  console.log('DONE');
})();
