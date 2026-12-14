// Usage: node overflow.js  -> measures horizontal overflow on each page at 3 widths
const { chromium } = require('playwright');
const PAGES = [
  '/', '/zika', '/mpox', '/cchf', '/about', '/docs/', '/about/governance', '/about/terms-of-use/data-use-terms',
  '/about/terms-of-use/open-data', '/about/terms-of-use/restricted-data', '/about/faq', '/about/governance/legal-notice',
  '/about/funding', '/news/', '/contact', '/api-documentation', '/seqsets', '/browse/select-organism',
  '/auth/login?returnTo=%2F', '/this-page-does-not-exist', '/docs/how-to/upload-sequences', '/about/members'
];
const BASE = process.env.BASE || 'https://pathoplexus.org';
const VIEWPORTS = [
  { name: '360', viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: '390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: '412', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 },
];
(async () => {
  const b = await chromium.launch();
  const out = [];
  for (const vp of VIEWPORTS) {
    const ctx = await b.newContext(vp);
    for (const path of PAGES) {
      const p = await ctx.newPage();
      let status = '';
      try {
        const resp = await p.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 });
        status = resp ? resp.status() : '';
        await p.waitForTimeout(800);
        const m = await p.evaluate(() => {
          const iw = innerWidth;
          const offenders = [];
          for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (r.right > iw + 1) {
              // skip if an ancestor with overflow hidden/auto/scroll clips it
              let a = el.parentElement, clipped = false;
              while (a && a !== document.body) {
                const cs = getComputedStyle(a);
                if (/(hidden|auto|scroll|clip)/.test(cs.overflowX)) { const ar = a.getBoundingClientRect(); if (ar.right <= iw + 1) { clipped = true; break; } }
                a = a.parentElement;
              }
              if (!clipped) offenders.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ').slice(0,3).join('.')} r=${Math.round(r.right)}`);
            }
          }
          const longWords = [];
          document.querySelectorAll('p,li,td,h1,h2,h3,a,span,div').forEach(el => {
            if (el.children.length === 0 && el.textContent.length > 25 && !/\s/.test(el.textContent.trim()) && el.scrollWidth > el.clientWidth + 2) longWords.push(el.textContent.trim().slice(0, 40));
          });
          const smallInputs = [...document.querySelectorAll('input,select,textarea')].filter(i => !['checkbox','radio','button','submit','range','file'].includes(i.type) && parseFloat(getComputedStyle(i).fontSize) < 16).map(i => (i.id||i.name||i.type) + ':' + getComputedStyle(i).fontSize);
          const tapSmall = [...document.querySelectorAll('a,button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32); }).map(e => (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 25) || e.tagName) + ` ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
          return {
            scrollW: document.documentElement.scrollWidth, innerW: iw, scale: visualViewport.scale,
            offenders: offenders.slice(0, 8), offenderCount: offenders.length,
            longWords: [...new Set(longWords)].slice(0, 5), smallInputs, tapSmall: tapSmall.slice(0, 10), tapSmallCount: tapSmall.length,
            title: document.title,
          };
        });
        out.push({ vp: vp.name, path, status, ...m });
        const flag = m.scrollW > m.innerW ? 'OVERFLOW' : 'ok';
        console.log(`${vp.name} ${path} [${status}] ${flag} scrollW=${m.scrollW} inner=${m.innerW} scale=${m.scale} offenders(hidden-ok?)=${m.offenderCount} tapSmall=${m.tapSmallCount} smallInputs=${m.smallInputs.length} longWords=${m.longWords.length}`);
        if (m.offenders.length && m.scrollW > m.innerW) console.log('   ', m.offenders.join(' | '));
        if (m.longWords.length) console.log('    longWords:', m.longWords.join(' | '));
        if (m.smallInputs.length) console.log('    smallInputs:', m.smallInputs.slice(0,12).join(' | '));
      } catch (e) {
        console.log(`${vp.name} ${path} ERROR ${e.message.split('\n')[0]}`);
        out.push({ vp: vp.name, path, error: e.message.split('\n')[0] });
      }
      await p.close();
    }
    await ctx.close();
  }
  require('fs').writeFileSync(process.env.OUT || 'overflow.json', JSON.stringify(out, null, 1));
  await b.close();
})();
