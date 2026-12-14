// Round-2 verification: group pages (several ids, chart width across sizes, w-full fix), organism metadataformat pages,
// large-text overflow at 320 (landing, docs). Metric: scrollWidth vs documentElement.clientWidth.
const { chromium, DEVICES, measure } = require('./lib');
const log = (o) => console.log(JSON.stringify(o));
const which = process.argv[2] || 'all';
(async () => {
  const b = await chromium.launch();
  const mobile = (w, h = 800) => ({ ...DEVICES.pixel7, viewport: { width: w, height: h } });

  if (which === 'all' || which === 'groups') {
    for (const id of ['2080', '1', '539', '2410']) for (const w of [360, 412]) {
      const p = await (await b.newContext(mobile(w))).newPage();
      await p.goto('https://pathoplexus.org/group/' + id, { waitUntil: 'networkidle', timeout: 60000 });
      await p.waitForSelector('canvas', { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(800);
      const m = await measure(p);
      const canvas = await p.evaluate(() => { const c = document.querySelector('canvas'); return c ? Math.round(c.getBoundingClientRect().width) : null; });
      log({ check: 'group', id, w, sw: m.sw, cw: m.cw, canvas, off: m.offenders[0] });
      await p.context().close();
    }
    // chart width across sizes, without and with the fix (w-full on card)
    for (const fix of [false, true]) {
      const p = await (await b.newContext(mobile(360))).newPage();
      await p.goto('https://pathoplexus.org/group/2080', { waitUntil: 'networkidle', timeout: 60000 });
      await p.waitForSelector('canvas'); await p.waitForTimeout(800);
      if (fix) await p.addStyleTag({ content: 'div.max-w-2xl.mx-auto.px-10{width:100%}' });
      const row = {};
      for (const w of [360, 412, 740, 1280]) {
        await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(900);
        const m = await measure(p);
        row[w] = { sw: m.sw, canvas: await p.evaluate(() => Math.round(document.querySelector('canvas').getBoundingClientRect().width)) };
      }
      log({ check: 'group-resize', fix, row });
      await p.context().close();
    }
  }

  if (which === 'all' || which === 'metaformat') {
    for (const org of ['andv', 'mpox', 'rsv-a', 'measles']) {
      const p = await (await b.newContext(DEVICES.android360)).newPage();
      await p.goto(`https://pathoplexus.org/${org}/submission/metadataformat`, { waitUntil: 'networkidle', timeout: 60000 });
      await p.waitForSelector('table'); await p.waitForTimeout(800);
      const before = await measure(p);
      await p.addStyleTag({ content: 'table input[type=text]{width:100%;min-width:0}' });
      await p.evaluate(() => document.querySelectorAll('table input[type=text]').forEach(i => { i.size = 1; }));
      await p.waitForTimeout(300);
      const after = await measure(p);
      log({ check: 'metaformat', org, status: 'ok', before: before.sw, after: after.sw, cw: before.cw });
      await p.context().close();
    }
  }

  if (which === 'all' || which === 'bigtext') {
    for (const [path, w] of [['/', 320], ['/', 360], ['/docs/how-to/upload-sequences', 320], ['/docs/how-to/upload-sequences', 360], ['/seq/PP_0081VV4.3', 320], ['/zika/search', 320]]) {
      const p = await (await b.newContext({ ...DEVICES.android360, viewport: { width: w, height: 640 } })).newPage();
      await p.goto('https://pathoplexus.org' + path, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(600);
      const base = await measure(p);
      await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; }); await p.waitForTimeout(500);
      const big = await measure(p);
      const detail = await p.evaluate(() => {
        const cw = document.documentElement.clientWidth;
        return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > cw + 0.5 && getComputedStyle(e).position !== 'fixed' && !e.closest('.fixed'); })
          .slice(0, 40).map(e => { const cs = getComputedStyle(e); return `${e.tagName}.${String(e.className).slice(0, 50)} w=${Math.round(e.getBoundingClientRect().width)} minW=${cs.minWidth} wd=${cs.width} ws=${cs.whiteSpace}`; }).slice(-6);
      });
      log({ check: 'bigtext', path, w, base: base.over, big: big.over, bigOff: big.offenders.slice(0, 2), deepest: detail });
      await p.context().close();
    }
  }
  await b.close();
})();
