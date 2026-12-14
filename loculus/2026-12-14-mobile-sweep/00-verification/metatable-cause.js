// Which cells force the metadata table wider than the screen? Lists the longest unbreakable tokens per column.
const { chromium, DEVICES } = require('./lib');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(DEVICES.android360)).newPage();
  for (const url of ['https://pathoplexus.org/docs/how-to/upload-raw-reads', 'https://pathoplexus.org/zika/submission/metadataformat']) {
    await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000);
    const r = await p.evaluate(() => {
      const t = [...document.querySelectorAll('table')].find(t => t.getBoundingClientRect().right > document.documentElement.clientWidth);
      if (!t) return null;
      const cols = [...t.querySelectorAll('thead th')].map((th) => ({ head: th.textContent.trim(), w: Math.round(th.getBoundingClientRect().width) }));
      const longest = {};
      for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => {
        for (const tok of td.textContent.split(/\s+/)) if (!longest[i] || tok.length > longest[i].length) longest[i] = tok;
      });
      return { tableW: Math.round(t.getBoundingClientRect().width), cols, longest };
    });
    console.log(url, JSON.stringify(r));
  }
  await b.close();
})();
