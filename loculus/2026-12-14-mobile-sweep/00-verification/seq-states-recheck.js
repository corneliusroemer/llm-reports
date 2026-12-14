// Re-measure 04's sequence-page "no overflow" states with the clientWidth metric (04 compared against innerWidth).
// States: load, each sequence tab, each Show more, (history) dialog. Never clicks Download/Copy.
const { chromium, DEVICES, measure } = require('./lib');
(async () => {
  const b = await chromium.launch();
  for (const dev of ['android360', 'pixel7']) for (const acc of ['PP_0081VV4.3', 'PP_0080F27.1', 'PP_000PTZV.3', 'PP_000SPJP.1']) {
    const p = await (await b.newContext(DEVICES[dev])).newPage();
    await p.goto('https://pathoplexus.org/seq/' + acc, { waitUntil: 'networkidle', timeout: 60000 });
    const res = { load: (await measure(p)).over };
    const handles = await p.$$('button, [role=tab]');
    let i = 0;
    for (const h of handles) {
      const t = ((await h.textContent()) || '').trim();
      if (!/^(Show more|.*sequence.*|.*Aligned.*|.*Amino acid.*)$/i.test(t) || /download|copy/i.test(t)) continue;
      if (!(await h.isVisible())) continue;
      await h.evaluate(e => e.click()); await p.waitForTimeout(500);
      res[`${i++}:${t.slice(0, 20)}`] = (await measure(p)).over;
      if (i >= 10) break;
    }
    const hist = p.getByRole('button', { name: /history/i }).first();
    if (await hist.count()) { await hist.evaluate(e => e.click()); await p.waitForTimeout(600); res.history = (await measure(p)).over; }
    console.log(JSON.stringify({ dev, acc, cw: (await measure(p)).cw, overflowPxByState: res }));
    await p.context().close();
  }
  await b.close();
})();
