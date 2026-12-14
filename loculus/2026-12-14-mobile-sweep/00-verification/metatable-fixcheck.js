// Fix check for the metadata table overflow: try candidate CSS changes in the live page and re-measure.
const { chromium, DEVICES, measure } = require('./lib');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(DEVICES.android360)).newPage();
  const url = process.argv[2] || 'https://pathoplexus.org/docs/how-to/upload-raw-reads';
  const load = async () => { await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1000); };
  await load();
  const inputs = await p.evaluate(() => [...document.querySelectorAll('table input[type=text]')].map(i => Math.round(i.getBoundingClientRect().width)));
  console.log('baseline', JSON.stringify(await measure(p)).slice(0, 160), 'allowed-values inputs widths', inputs.slice(0, 3));
  await p.evaluate(() => document.querySelectorAll('table input[type=text]').forEach(i => { i.style.minWidth = '0'; i.style.width = '100%'; i.size = 1; }));
  await p.waitForTimeout(300);
  console.log('inputs w-full min-w-0 size=1', JSON.stringify(await measure(p)).slice(0, 160));
  await load();
  await p.evaluate(() => document.querySelectorAll('table').forEach(t => { const w = document.createElement('div'); w.style.overflowX = 'auto'; t.parentNode.insertBefore(w, t); w.appendChild(t); }));
  await p.waitForTimeout(300);
  console.log('table wrapped in overflow-x-auto', JSON.stringify(await measure(p)).slice(0, 160));
  await b.close();
})();
