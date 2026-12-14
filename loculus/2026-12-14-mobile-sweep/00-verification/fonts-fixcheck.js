// Does one unlayered CSS rule (as it would sit in website/src/styles/base.css) lift every text-entry control to 16px?
const { chromium, DEVICES, smallInputs } = require('./lib');
const RULE = `@media (max-width: 639px) { input:not([type=checkbox]):not([type=radio]), select, textarea { font-size: 16px; } }`;
(async () => {
  const b = await chromium.launch();
  for (const [path, open] of [['/zika/search', 'drawer'], ['/docs/how-to/upload-raw-reads', null], ['/zika/search', 'menu']]) {
    const p = await (await b.newContext(DEVICES.pixel7)).newPage();
    await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 });
    if (open === 'drawer') { await p.getByRole('button', { name: /modify search query/i }).tap(); await p.waitForTimeout(800); }
    if (open === 'menu') { await p.getByRole('button', { name: /open main menu/i }).tap(); await p.waitForTimeout(800); }
    const before = (await smallInputs(p)).filter(f => f.fs < 16).length;
    const layered = await p.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.constructor.name === 'CSSLayerBlockRule' && r.name === 'utilities'); } catch { return false; } }));
    await p.addStyleTag({ content: RULE }); await p.waitForTimeout(300);
    const left = (await smallInputs(p)).filter(f => f.fs < 16);
    const ow = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    console.log(JSON.stringify({ path, open, tailwindUtilitiesLayered: layered, under16Before: before, under16After: left.length, left: left.map(f => f.name).slice(0, 4), overflowAfter: ow }));
    await p.context().close();
  }
  await b.close();
})();
