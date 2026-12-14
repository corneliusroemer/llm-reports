// Text-entry controls under 16px (iOS Safari zooms on focus) on the main reader pages, Pixel 7 profile.
// Computed style only: WebKit is not installed, so the zoom itself is not observed.
const { chromium, DEVICES, smallInputs } = require('./lib');
(async () => {
  const b = await chromium.launch();
  const pages = [
    ['/', null], ['/zika/search', 'drawer'], ['/seq/PP_0081VV4.3', null], ['/docs/', null],
    ['/docs/how-to/upload-raw-reads', null], ['/contact', null], ['/zika/search', 'menu'],
  ];
  for (const [path, open] of pages) {
    const p = await (await b.newContext(DEVICES.pixel7)).newPage();
    await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(800);
    if (open === 'drawer') { await p.getByRole('button', { name: /modify search query/i }).tap(); await p.waitForTimeout(800); }
    if (open === 'menu') { await p.getByRole('button', { name: /open main menu/i }).tap(); await p.waitForTimeout(800); }
    const all = (await smallInputs(p)).filter(f => f.onscreen);
    const by = {};
    for (const f of all) { const k = `${f.fs}px ${f.tag}${f.type && f.tag === 'input' ? ':' + f.type : ''}`; by[k] = (by[k] || 0) + 1; }
    const examples = [...new Map(all.filter(f => f.fs < 16).map(f => [f.cls.slice(0, 40), `${f.fs}px ${f.tag} "${String(f.name).slice(0, 30)}"`])).values()].slice(0, 6);
    console.log(JSON.stringify({ path, open, counts: by, under16examples: examples }));
    await p.context().close();
  }
  await b.close();
})();
