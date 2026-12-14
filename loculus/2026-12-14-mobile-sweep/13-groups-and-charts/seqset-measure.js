// Seqset pages at 360/390/412 + landscape. Metric: documentElement.scrollWidth vs clientWidth (innerWidth/scale are blind).
// Usage: node seqset-measure.js <label> <url...>   Chromium only (iPhone 13 = Chromium with iPhone viewport).
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const DIR = __dirname;
const DEVS = {
  w360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: devices['Pixel 7'].userAgent },
  w390: { ...devices['iPhone 13'] },
  w412: { ...devices['Pixel 7'] },
};
const METRIC = () => {
  const cw = document.documentElement.clientWidth;
  const culprits = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.fixed') || el.closest('[aria-hidden="true"]')) continue;
    let p = el.parentElement, clipped = false;
    while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (/(auto|scroll|hidden|clip)/.test(o)) { clipped = true; break; } p = p.parentElement; }
    if (clipped) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.right > cw + 0.5) culprits.push(`${el.tagName.toLowerCase()}.${(typeof el.className === 'string' ? el.className : '').slice(0, 50)} R${Math.round(r.right)}`);
  }
  const canv = [...document.querySelectorAll('canvas')].map((c) => Math.round(c.getBoundingClientRect().width));
  return { cw, sw: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(2), culprits: culprits.slice(0, 6), canvasW: canv };
};
(async () => {
  const label = process.argv[2]; const urls = process.argv.slice(3);
  const browser = await chromium.launch();
  const out = fs.createWriteStream(path.join(DIR, 'data', `seqset-${label}.jsonl`), { flags: 'a' });
  for (const url of urls) for (const [name, dev] of Object.entries(DEVS)) {
    const ctx = await browser.newContext(dev); const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const rec = { url, dev: name, steps: {} };
    const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
    try {
      const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      rec.status = resp && resp.status(); rec.finalUrl = page.url();
      await page.waitForTimeout(1200);
      rec.steps.load = await page.evaluate(METRIC);
      // tap things that exist; record untapped if no element
      const tapTargets = [
        ['toggleSize', 'button:has-text("Toggle size")'],
        ['citeLink', 'a[href*="crossref"], a[href*="doi.org"]'],
        ['cited', 'button:has-text("Cited in"), a:has-text("SeqSet Citations"), span:has-text("No citations")'],
      ];
      for (const [key, sel] of tapTargets) {
        const loc = page.locator(sel).first();
        if (!(await loc.count())) { rec.steps[key] = 'absent'; continue; }
        try {
          await loc.scrollIntoViewIfNeeded({ timeout: 3000 });
          const popupP = page.waitForEvent('popup', { timeout: 1500 }).catch(() => null);
          await loc.tap({ timeout: 4000 });
          const popup = await popupP; if (popup) { rec.steps[key + 'Popup'] = popup.url(); await popup.close(); }
          await page.waitForTimeout(500);
          rec.steps[key] = await page.evaluate(METRIC);
          await page.keyboard.press('Escape').catch(() => {});
          await page.waitForTimeout(300);
          rec.steps[key + 'AfterEsc'] = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        } catch (e) { rec.steps[key] = 'untapped: ' + String(e).slice(0, 100); }
      }
      rec.steps.table = await page.evaluate(() => { const t = document.querySelector('table'); if (!t) return null; const p = t.parentElement; return { tableW: Math.round(t.getBoundingClientRect().width), parentW: Math.round(p.getBoundingClientRect().width), parentOverflowX: getComputedStyle(p).overflowX, rows: t.querySelectorAll('tbody tr').length }; });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(500);
      rec.steps.afterScroll = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      if (name === 'w360') await page.screenshot({ path: path.join(DIR, 'shots', `seqset-${label}-${name}.png`), fullPage: false }).catch(() => {});
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.setViewportSize({ width: 740, height: 360 }); await page.waitForTimeout(1000);
      rec.steps.landscape = await page.evaluate(METRIC);
      await page.setViewportSize({ width: dev.viewport ? dev.viewport.width : 390, height: dev.viewport ? dev.viewport.height : 844 }); await page.waitForTimeout(1000);
      rec.steps.backPortrait = await page.evaluate(METRIC);
    } catch (e) { rec.error = String(e).slice(0, 200); }
    rec.pageErrors = errs.slice(0, 5);
    out.write(JSON.stringify(rec) + '\n');
    console.log(label, name, url.split('/').pop(), rec.error ? 'ERR ' + rec.error.slice(0, 90) : `load sw=${rec.steps.load?.sw} cw=${rec.steps.load?.cw} canv=${rec.steps.load?.canvasW} culprits=${(rec.steps.load?.culprits||[]).length}`);
    await ctx.close();
  }
  out.end(); await browser.close();
})();
