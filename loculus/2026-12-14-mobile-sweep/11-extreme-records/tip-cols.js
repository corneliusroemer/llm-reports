// Usage: node tip-cols.js -> at 390px, after scrolling table right: list truncated cells (header name, x in scroller) to find a visible one.
const { chromium } = require('playwright');
const COLS = ['authors','authorAffiliations','comment','insdcAccessionFull','biosampleAccession','bioprojectAccession','sequencedByOrganization','submitter','groupName','sampleCollectionDate'];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  await page.goto('https://pathoplexus.org/zika/search?' + COLS.map(c => `column_${c}=true`).join('&'), { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(1000);
  await page.locator('.overflow-x-scroll').first().evaluate(el => { el.scrollLeft = el.scrollWidth; }); await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const sc = document.querySelector('.overflow-x-scroll').getBoundingClientRect();
    const hdrs = [...document.querySelectorAll('thead th')].map(t => t.textContent.trim());
    const rows = [...document.querySelectorAll('tbody tr')].slice(0, 6);
    const out = [];
    rows.forEach((tr, ri) => [...tr.querySelectorAll('td')].forEach((td, ci) => {
      const c = td.querySelector('[data-tooltip-id="table-tip"]'); if (!c) return;
      const r = c.getBoundingClientRect();
      out.push({ ri, ci, hdr: hdrs[ci], left: Math.round(r.left - sc.left), right: Math.round(r.right - sc.left), top: Math.round(r.top), inView: r.left >= sc.left && r.right <= sc.right && r.top >= 0 && r.bottom <= innerHeight, vh: innerHeight });
    }));
    return { scrollerW: Math.round(sc.width), count: out.length, sample: out.slice(0, 12), visible: out.filter(o => o.inView).slice(0, 5) };
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
