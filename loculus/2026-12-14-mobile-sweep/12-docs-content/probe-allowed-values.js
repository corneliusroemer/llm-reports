// Measure the widths of the AllowedValuesList controls inside the metadata table at 360px (read-only).
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 } });
  const p = await ctx.newPage();
  await p.goto(process.argv[2] || 'https://pathoplexus.org/zika/submission/metadataformat', { waitUntil: 'load', timeout: 45000 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const inp = document.querySelector('input[id^="allowed-values-search-"]');
    const btn = [...document.querySelectorAll('table button')].find((x) => /Copy values/.test(x.textContent));
    const td = inp && inp.closest('td');
    const tbl = document.querySelector('table');
    return {
      tableWidth: Math.round(tbl.getBoundingClientRect().width),
      searchInputWidth: inp ? Math.round(inp.getBoundingClientRect().width) : null,
      searchInputClass: inp ? inp.className : null,
      copyButtonWidth: btn ? Math.round(btn.getBoundingClientRect().width) : null,
      descriptionCellWidth: td ? Math.round(td.getBoundingClientRect().width) : null,
      descriptionCellMinContent: td ? (() => { const d = td.cloneNode(true); d.style.cssText = 'position:absolute;width:min-content;visibility:hidden'; document.body.appendChild(d); const w = Math.round(d.getBoundingClientRect().width); d.remove(); return w; })() : null,
    };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
