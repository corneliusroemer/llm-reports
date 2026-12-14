// Side effects of the proposed 16px input rule at narrow widths: does any page start overflowing? (docs search is a flex-1 input without min-w-0)
const { chromium, DEVICES, measure } = require('./lib');
const RULE = '@media (max-width: 639px) { input:not([type=checkbox]):not([type=radio]), select, textarea { font-size: 16px; } }';
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 360]) for (const path of ['/', '/docs/how-to/upload-sequences', '/zika/search', '/seq/PP_0081VV4.3']) {
    const p = await (await b.newContext({ ...DEVICES.android360, viewport: { width: w, height: 640 } })).newPage();
    await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 });
    const before = (await measure(p)).over;
    await p.addStyleTag({ content: RULE }); await p.waitForTimeout(400);
    const m = await measure(p);
    await p.addStyleTag({ content: 'input.flex-1.ml-2{min-width:0}' }); await p.waitForTimeout(300);
    console.log(JSON.stringify({ w, path, before, withRule: m.over, off: m.offenders[0] || null, withRulePlusMinW0: (await measure(p)).over }));
    await p.context().close();
  }
  await b.close();
})();
