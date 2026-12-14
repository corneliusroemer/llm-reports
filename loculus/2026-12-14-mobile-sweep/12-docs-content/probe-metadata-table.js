// Which metadata-table cell sets the table's min-content width at 360px? (read-only)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 } });
  const p = await ctx.newPage();
  await p.goto(process.argv[2] || 'https://pathoplexus.org/zika/submission/metadataformat', { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const t = document.querySelector('table');
    const cols = [...t.rows[0].cells].map((c) => c.textContent.trim());
    const out = { tableW: Math.round(t.getBoundingClientRect().width), parentW: t.parentElement.clientWidth, cols, cells: [] };
    // per-column: the widest min-content, measured by temporarily forcing width:min-content on each cell
    for (let ci = 0; ci < cols.length; ci++) {
      let max = 0, who = '';
      for (const row of t.rows) {
        const c = row.cells[ci]; if (!c) continue;
        const prev = c.style.width; c.style.width = 'min-content';
        const w = Math.round(c.getBoundingClientRect().width);
        c.style.width = prev;
        if (w > max) { max = w; who = c.textContent.trim().slice(0, 50).replace(/\s+/g,' '); }
      }
      out.cells.push({ col: cols[ci], minContentMax: max, widestCell: who });
    }
    const nowrap = [...t.querySelectorAll('.whitespace-nowrap')].length;
    out.nowrapElements = nowrap;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
