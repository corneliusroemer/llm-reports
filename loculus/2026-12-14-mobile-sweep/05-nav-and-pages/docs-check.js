// Docs/about/group pages: visible small text inputs, wide <pre>/<table> not inside a scroller, long unbroken words. Read-only.
const { chromium } = require('playwright');
const BASE = 'https://pathoplexus.org';
(async () => {
  const b = await chromium.launch();
  const seed = await (async () => { const p = await (await b.newContext()).newPage(); await p.goto(BASE + '/docs/', { waitUntil: 'networkidle' }); const h = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/docs/"]')].map(a => a.getAttribute('href').split('#')[0]))]); return h; })();
  const docPages = [...new Set(['/docs/', ...seed])].slice(0, 30);
  console.log('docs pages found:', docPages.length);
  const targets = [...docPages, '/group/2080', '/about/governance/values', '/about/eb', '/about/sab', '/contact', '/about/faq', '/api-documentation', '/zika'];
  for (const w of [360, 390, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    for (const path of targets) {
      const p = await ctx.newPage();
      try {
        const resp = await p.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 });
        await p.waitForTimeout(500);
        const r = await p.evaluate((w) => {
          const vis = (el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
          const smallVisInputs = [...document.querySelectorAll('input,select,textarea')].filter(i => vis(i) && !['checkbox','radio','submit','button','range','file','hidden'].includes(i.type) && parseFloat(getComputedStyle(i).fontSize) < 16).map(i => (i.name || i.id || i.placeholder || i.type) + ':' + getComputedStyle(i).fontSize + ' w=' + Math.round(i.getBoundingClientRect().width));
          const wideBlocks = [];
          document.querySelectorAll('pre, table, img, iframe, video').forEach(el => {
            if (!vis(el)) return;
            let a = el.parentElement, clipped = false;
            while (a && a !== document.body) { const cs = getComputedStyle(a); if (/(hidden|auto|scroll|clip)/.test(cs.overflowX)) { clipped = true; break; } a = a.parentElement; }
            const r = el.getBoundingClientRect();
            if (r.right > w + 1 && !clipped) wideBlocks.push(el.tagName.toLowerCase() + ' right=' + Math.round(r.right) + ' w=' + Math.round(r.width));
            else if (el.scrollWidth > el.clientWidth + 2 && el.tagName === 'PRE' && !clipped) wideBlocks.push('pre scrollable (in-box) sw=' + el.scrollWidth + ' cw=' + el.clientWidth);
          });
          const longWords = [];
          document.querySelectorAll('p,li,td,th,h1,h2,h3,h4,code,a').forEach(el => { const t = (el.textContent || '').trim(); if (el.children.length === 0 && t.length > 22 && !/\s/.test(t) && el.getBoundingClientRect().width > 0 && el.scrollWidth > el.clientWidth + 2) longWords.push(t.slice(0, 50)); });
          return { scrollW: document.documentElement.scrollWidth, innerW: w, smallVisInputs: smallVisInputs.slice(0, 6), wideBlocks: wideBlocks.slice(0, 6), longWords: [...new Set(longWords)].slice(0, 4), status: null, nPre: document.querySelectorAll('pre').length, nTable: document.querySelectorAll('table').length };
        }, w);
        r.status = resp && resp.status();
        const flag = r.scrollW > w ? 'OVERFLOW' : 'ok';
        console.log(`${w} ${path} [${r.status}] ${flag} scrollW=${r.scrollW} pre=${r.nPre} table=${r.nTable} visSmallInputs=${JSON.stringify(r.smallVisInputs)} wide=${JSON.stringify(r.wideBlocks)} longWords=${JSON.stringify(r.longWords)}`);
      } catch (e) { console.log(`${w} ${path} ERROR ${e.message.split('\n')[0].slice(0, 120)}`); }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
})();
