// Nonexistent seqset version / id: HTTP status and what a reader sees (13 I3).
const { chromium, DEVICES } = require('./lib');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(DEVICES.pixel7)).newPage();
  for (const u of ['/seqsets/PP_SS_2.1', '/seqsets/PP_SS_2.2', '/seqsets/PP_SS_99.1']) {
    const r = await p.goto('https://pathoplexus.org' + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    const txt = await p.evaluate(() => { const m = document.querySelector('main') || document.body; return m.innerText.replace(/\s+/g, ' ').slice(0, 200); });
    const err = await p.evaluate(() => [...document.querySelectorAll('[role=alert], .Toastify, [class*=toast]')].map(e => e.innerText.slice(0, 160)));
    console.log(JSON.stringify({ u, status: r.status(), title: await p.title(), err, txt }));
  }
  await b.close();
})();
