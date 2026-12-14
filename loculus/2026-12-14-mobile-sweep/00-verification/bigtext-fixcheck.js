// Large text (root 20px) at 320: test candidate fixes for landing (V1) and docs search (V2) live.
const { chromium, DEVICES, measure } = require('./lib');
const cases = [
  ['/', 'none', ''],
  ['/', 'drop min-w-[14rem]', '.min-w-\\[14rem\\]{min-width:0 !important}'],
  ['/', 'grid-cols-[minmax(0,1fr)]', 'section.grid.items-start{grid-template-columns:minmax(0,1fr)}'],
  ['/docs/how-to/upload-sequences', 'none', ''],
  ['/docs/how-to/upload-sequences', 'input min-w-0', 'input.flex-1.ml-2{min-width:0;width:100%}'],
];
(async () => {
  const b = await chromium.launch();
  for (const [path, label, css] of cases) {
    const p = await (await b.newContext({ ...DEVICES.android360, viewport: { width: 320, height: 640 } })).newPage();
    await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 });
    await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
    if (css) await p.addStyleTag({ content: css });
    await p.waitForTimeout(500);
    const m = await measure(p);
    console.log(JSON.stringify({ path, label, over: m.over, off: m.offenders.slice(0, 2) }));
    await p.context().close();
  }
  await b.close();
})();
