// Read-only measurement of one page at 360/390/412px, plus tap-tooltip and orientation checks.
// Usage: node measure.js <label> <url> [more urls...]   (env: STEPS=tap,rotate  default: both)
// Writes JSON lines to data/<label>.jsonl and screenshots of overflowing/chart states to shots/.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const DEVS = {
  w360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
  w390: { ...devices['iPhone 13'] },      // Chromium only; WebKit not installed
  w412: { ...devices['Pixel 7'] },
};

const MEASURE = () => {
  const iw = innerWidth;
  const over = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > iw + 0.5) {
      const cls = (typeof el.className === 'string' ? el.className : '').slice(0, 60);
      over.push(`${el.tagName.toLowerCase()}.${cls} R${Math.round(r.right)}`);
    }
  }
  const canvases = [...document.querySelectorAll('canvas')].map((c) => {
    const r = c.getBoundingClientRect();
    const card = c.closest('div.px-10, div[class*="px-10"]');
    const cr = card ? card.getBoundingClientRect() : null;
    const cs = card ? getComputedStyle(card) : null;
    const host = c.parentElement;
    return {
      cssW: Math.round(r.width), cssH: Math.round(r.height), attrW: c.width, attrH: c.height,
      left: Math.round(r.left), right: Math.round(r.right),
      hostW: host ? Math.round(host.getBoundingClientRect().width) : null,
      cardW: cr ? Math.round(cr.width) : null, cardPadX: cs ? cs.paddingLeft + '/' + cs.paddingRight : null,
      cardMinWidth: cs ? cs.minWidth : null,
      canvasMinWidth: getComputedStyle(c).minWidth, canvasStyleWidth: c.style.width,
    };
  });
  const tables = [...document.querySelectorAll('table')].map((t) => {
    const p = t.parentElement;
    return { w: Math.round(t.getBoundingClientRect().width), parentW: Math.round(p.getBoundingClientRect().width), parentOverflowX: getComputedStyle(p).overflowX, sw: t.scrollWidth };
  });
  const longText = [...document.querySelectorAll('td, dd, span, a')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length;
  return {
    innerW: iw, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale,
    overCount: over.length, over: over.slice(0, 8), canvases, tables,
    h1: (document.querySelector('h1') || {}).textContent?.trim().slice(0, 80),
    contactRows: [...document.querySelectorAll('td')].map((t) => t.textContent.trim()).slice(0, 12),
  };
};

async function main() {
  const label = process.argv[2];
  const urls = process.argv.slice(3);
  const steps = (process.env.STEPS || 'load,tap,rotate').split(',');
  const browser = await chromium.launch();
  const out = fs.createWriteStream(path.join(DIR, 'data', label + '.jsonl'), { flags: 'a' });
  for (const url of urls) {
    for (const [name, dev] of Object.entries(DEVS)) {
      const ctx = await browser.newContext(dev);
      const page = await ctx.newPage();
      page.setDefaultTimeout(25000);
      const consoleErrs = [];
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleErrs.push(m.type() + ': ' + m.text().slice(0, 160)); });
      page.on('pageerror', (e) => consoleErrs.push('pageerror: ' + String(e).slice(0, 160)));
      const rec = { url, dev: name };
      try {
        const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
        rec.status = resp && resp.status();
        await page.waitForTimeout(1200);
        if (steps.includes('load')) {
          rec.load = await page.evaluate(MEASURE);
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await page.waitForTimeout(500);
          rec.afterScroll = await page.evaluate(() => ({ docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale }));
          await page.evaluate(() => window.scrollTo(0, 0));
          if (rec.load.overCount > 0 || rec.load.docScrollW > rec.load.innerW) {
            await page.screenshot({ path: path.join(DIR, 'shots', `${label}-${name}-load.png`), fullPage: false });
          }
        }
        if (steps.includes('tap') && rec.load && rec.load.canvases.length) {
          const c = page.locator('canvas').first();
          await c.scrollIntoViewIfNeeded();
          const box = await c.boundingBox();
          // Tap the middle of the plot, and the right-hand edge where a tooltip would spill
          await page.tap('canvas', { position: { x: box.width / 2, y: box.height / 2 } });
          await page.waitForTimeout(400);
          rec.tapMid = await page.evaluate(MEASURE);
          await page.screenshot({ path: path.join(DIR, 'shots', `${label}-${name}-tap-mid.png`) });
          await page.tap('canvas', { position: { x: box.width - 4, y: box.height / 2 } });
          await page.waitForTimeout(400);
          rec.tapRightEdge = { docScrollW: await page.evaluate(() => document.documentElement.scrollWidth), scale: await page.evaluate(() => visualViewport.scale) };
          await page.screenshot({ path: path.join(DIR, 'shots', `${label}-${name}-tap-right.png`) });
        }
        if (steps.includes('rotate') && rec.load && rec.load.canvases.length) {
          const before = rec.load.canvases[0];
          await page.setViewportSize({ width: 740, height: 360 });
          await page.waitForTimeout(1200);
          rec.landscape = await page.evaluate(MEASURE);
          await page.setViewportSize({ width: DEVS[name].viewport ? DEVS[name].viewport.width : 390, height: DEVS[name].viewport ? DEVS[name].viewport.height : 844 });
          await page.waitForTimeout(1200);
          rec.backPortrait = await page.evaluate(MEASURE);
          rec.canvasBefore = before.cssW;
          await page.screenshot({ path: path.join(DIR, 'shots', `${label}-${name}-rotated-back.png`) });
        }
      } catch (e) {
        rec.error = String(e).slice(0, 300);
      }
      rec.consoleErrs = consoleErrs.slice(0, 10);
      out.write(JSON.stringify(rec) + '\n');
      console.log(label, name, url, rec.error ? 'ERR ' + rec.error.slice(0, 120) : `doc=${rec.load && rec.load.docScrollW} inner=${rec.load && rec.load.innerW} overCount=${rec.load && rec.load.overCount} canvas=${rec.load && rec.load.canvases.map(c=>c.cssW).join('|')}`);
      await ctx.close();
    }
  }
  out.end();
  await browser.close();
}
main();
