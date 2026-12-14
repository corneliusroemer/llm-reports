// Docs/content audit at 360 and 390 px (Chromium, Pixel 7 UA with viewport override, touch).
// Read-only: loads pages, measures, opens the docs menu and types into the docs search box.
// Usage: NODE_PATH=$(npm root -g) node docs-audit.js [--limit N]
// Writes data/audit.jsonl (one record per page x width), shots/ for failing pages.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const here = __dirname;
const urls = JSON.parse(fs.readFileSync(path.join(here, 'data', 'urls.json'), 'utf8'));
const widths = [360, 390];
const outFile = path.join(here, 'data', 'audit.jsonl');
const shotDir = path.join(here, 'shots');
const limit = process.argv.includes('--limit') ? +process.argv[process.argv.indexOf('--limit') + 1] : urls.length;
fs.writeFileSync(outFile, '');

// Runs in page. Plain data only.
function measure(nominal) {
  // Under isMobile, window.innerWidth grows with the content, hiding overflow: use the nominal width.
  const iw = nominal;
  const de = document.documentElement;
  const cls = (el) => (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).slice(0, 3).join('.');
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls(el) ? '.' + cls(el) : '');
  const scrollerAncestor = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) && a.clientWidth < a.scrollWidth + 1 && a.getBoundingClientRect().width > 0) return desc(a) + ' overflowX=' + cs.overflowX;
      if (/(auto|scroll)/.test(cs.overflowX)) return desc(a) + ' overflowX=' + cs.overflowX;
    }
    return null;
  };
  // 1. outermost elements past the right edge
  const past = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > iw + 0.5) past.push({ el, r });
  }
  const set = new Set(past.map((o) => o.el));
  const outer = past.filter((o) => { for (let a = o.el.parentElement; a; a = a.parentElement) if (set.has(a)) return false; return true; });
  const offenders = outer.slice(0, 10).map(({ el, r }) => ({
    desc: desc(el), text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
    left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width),
    inScroller: scrollerAncestor(el),
  }));
  // 2. content region: tables, pre, code, images, iframes, long text blocks
  const content = document.querySelector('.mdContainer') || document.querySelector('main') || document.body;
  const wide = [];
  const sel = 'table, pre, img, iframe, svg, figure, video, p, li, td, th, h1, h2, h3, h4, code, a';
  for (const el of content.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    const cs = getComputedStyle(el);
    const hidden = cs.display === 'none' || cs.visibility === 'hidden';
    if (hidden) continue;
    const spill = el.scrollWidth - el.clientWidth;
    const clipped = /(hidden|clip)/.test(cs.overflowX) && spill > 1;
    const spilling = cs.overflowX === 'visible' && spill > 1 && cs.display !== 'inline';
    const outsideViewport = r.right > iw + 0.5;
    if (clipped || spilling || (outsideViewport && el.tagName !== 'A' && el.tagName !== 'CODE')) {
      wide.push({
        desc: desc(el), text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50),
        left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width),
        clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, overflowX: cs.overflowX,
        clipped, spill, inScroller: scrollerAncestor(el),
      });
    }
  }
  // tables: is each one inside a horizontal scroller?
  const tables = [...content.querySelectorAll('table')].map((t) => {
    const r = t.getBoundingClientRect();
    return { rows: t.rows.length, width: Math.round(r.width), right: Math.round(r.right), clientWidth: t.parentElement.clientWidth, inScroller: scrollerAncestor(t) };
  });
  const codeBlocks = [...content.querySelectorAll('pre')].map((p) => ({ width: Math.round(p.getBoundingClientRect().width), scrollWidth: p.scrollWidth, clientWidth: p.clientWidth, overflowX: getComputedStyle(p).overflowX }));
  const images = [...content.querySelectorAll('img')].map((i) => ({ src: (i.getAttribute('src') || '').slice(0, 80), width: Math.round(i.getBoundingClientRect().width), right: Math.round(i.getBoundingClientRect().right), broken: i.complete && i.naturalWidth === 0 }));
  // longest unbroken token in running text
  let longest = { len: 0, text: '' };
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    for (const tok of n.textContent.split(/\s+/)) {
      if (tok.length > longest.len) longest = { len: tok.length, text: tok.slice(0, 60) };
    }
  }
  // fixed/sticky elements that sit at the top of the viewport (could hide anchored targets)
  const fixedTop = [];
  for (const el of document.body.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if ((cs.position === 'fixed' || cs.position === 'sticky') && el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().top <= 1 && cs.display !== 'none' && el.getBoundingClientRect().height < 400) {
      fixedTop.push({ desc: desc(el), height: Math.round(el.getBoundingClientRect().height), position: cs.position });
    }
  }
  // inputs under 16px
  const inputs = [...document.querySelectorAll('input, select, textarea')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !['checkbox', 'radio', 'hidden', 'submit', 'button'].includes(el.type);
  }).map((el) => ({ desc: desc(el), placeholder: el.placeholder || el.getAttribute('aria-label') || '', fontSize: parseFloat(getComputedStyle(el).fontSize) }));
  return {
    innerWidth: iw, innerWidthLive: window.innerWidth, clientWidth: de.clientWidth, scrollWidth: de.scrollWidth, overflowPx: de.scrollWidth - iw,
    visualScale: window.visualViewport ? +window.visualViewport.scale.toFixed(3) : null,
    title: document.title.slice(0, 120), h1: (document.querySelector('h1')?.textContent || '').trim().slice(0, 100),
    offenders, wide: wide.slice(0, 15), wideCount: wide.length,
    tables, codeBlocks, images, longest, fixedTop, inputs,
    hasDocsMenu: !!document.querySelector('nav.docs-menu'),
  };
}

async function runOne(browser, url, width) {
  const dev = devices['Pixel 7'];
  const ctx = await browser.newContext({ ...dev, viewport: { width, height: 740 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const rec = { url, width, status: null, error: null, menu: null, search: null };
  try {
    const resp = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch((e) => { rec.error = String(e).slice(0, 200); return null; });
    rec.status = resp ? resp.status() : null;
    await page.waitForTimeout(1200);
    Object.assign(rec, await page.evaluate(measure, width));
    // docs menu on mobile: open the disclosure button and measure the menu and its links
    const btn = page.locator('nav.docs-menu button').first();
    if (await btn.count() && await btn.isVisible()) {
      const bb = await btn.boundingBox();
      rec.menuButton = { w: Math.round(bb.width), h: Math.round(bb.height), x: Math.round(bb.x) };
      await btn.tap();
      await page.waitForTimeout(400);
      rec.menu = await page.evaluate(() => {
        const panel = document.querySelector('nav.docs-menu [id*=headlessui-disclosure-panel], nav.docs-menu > div:nth-child(2)') || document.querySelector('nav.docs-menu');
        const links = [...document.querySelectorAll('nav.docs-menu a')].map((a) => a.getBoundingClientRect());
        const visLinks = links.filter((r) => r.height > 0);
        return {
          linkCount: links.length,
          maxRight: Math.max(0, ...visLinks.map((r) => Math.round(r.right))),
          minLinkHeight: visLinks.length ? Math.min(...visLinks.map((r) => Math.round(r.height))) : null,
          panelVisible: !!panel && panel.getBoundingClientRect().height > 0,
          docScrollWidth: document.documentElement.scrollWidth,
        };
      });
      // tap a non-current menu link and confirm navigation
      if (rec.menu.linkCount > 1 && url.includes('/docs/')) {
        const link = page.locator('nav.docs-menu a[href^="/docs/"]').filter({ hasNot: page.locator('[aria-current]') });
        const hrefs = await page.locator('nav.docs-menu a[href^="/docs/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
        const target = hrefs.find((h) => !url.endsWith(h));
        if (target) {
          await page.locator(`nav.docs-menu a[href="${target}"]`).first().tap();
          await page.waitForLoadState('domcontentloaded');
          await page.waitForTimeout(600);
          rec.menuTapNavigatedTo = new URL(page.url()).pathname;
          rec.menuTapTarget = target;
        }
      }
      if (rec.menuTapNavigatedTo === undefined) {
        // nothing navigated; keep going
      }
    }
    // docs search: input font size, typing, dropdown position (no navigation)
    const si = page.locator('input[aria-label="Search documentation"]');
    if (await si.count()) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const sbb = await si.first().boundingBox();
      rec.search = { fontSize: await si.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), boxW: sbb ? Math.round(sbb.width) : null };
      // some pages render the search form before hydration finishes; wait for the input to be enabled
      await page.waitForFunction(() => { const i = document.querySelector('input[aria-label="Search documentation"]'); return i && !i.disabled; }, null, { timeout: 8000 }).catch(() => {});
      await si.first().tap().catch(() => {});
      await page.keyboard.type('virus', { delay: 20 }).catch(() => {});
      await page.waitForTimeout(500);
      rec.search.dropdown = await page.evaluate((nominal) => {
        const d = document.querySelector('input[aria-label="Search documentation"]')?.closest('.relative')?.querySelector('.absolute.top-full');
        if (!d) return null;
        const r = d.getBoundingClientRect();
        return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height), items: d.querySelectorAll('a').length, docScrollWidth: document.documentElement.scrollWidth, nominal };
      }, width);
      rec.search.afterTypeScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      rec.search.afterTypeVisualScale = await page.evaluate(() => window.visualViewport ? +window.visualViewport.scale.toFixed(3) : null);
    }
    const bad = (rec.overflowPx > 0) || rec.wideCount > 0 || (rec.menu && rec.menu.maxRight > width) || (rec.visualScale !== 1) || (rec.search && (rec.search.afterTypeScrollWidth > width || rec.search.afterTypeVisualScale !== 1));
    if (bad) {
      const name = url.replace(/^https?:\/\//, '').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 90) + '_w' + width + '.png';
      await page.screenshot({ path: path.join(shotDir, name), fullPage: false }).catch(() => {});
      rec.screenshot = 'shots/' + name;
    }
  } catch (e) { rec.error = String(e).slice(0, 300); }
  await ctx.close();
  fs.appendFileSync(outFile, JSON.stringify(rec) + '\n');
  return rec;
}

(async () => {
  const browser = await chromium.launch();
  const jobs = [];
  for (const u of urls.slice(0, limit)) for (const w of widths) jobs.push([u, w]);
  let i = 0;
  const workers = Array.from({ length: 4 }, async () => {
    while (i < jobs.length) {
      const [u, w] = jobs[i++];
      const r = await runOne(browser, u, w);
      console.log(`${i}/${jobs.length} w${w} ${u.replace('https://pathoplexus.org', '')} doc=${r.scrollWidth} inner=${r.innerWidth} overflow=${r.overflowPx} wide=${r.wideCount} menuMax=${r.menu && r.menu.maxRight} search=${r.search && r.search.fontSize} ${r.error ? 'ERR ' + r.error.slice(0, 80) : ''}`);
    }
  });
  await Promise.all(workers);
  await browser.close();
  console.log('DONE');
})();
