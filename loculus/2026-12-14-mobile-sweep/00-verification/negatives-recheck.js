// Re-check "no overflow" claims from 01/02/03 with the clientWidth metric (their scrollWidth-vs-innerWidth test is blind
// in Chromium mobile emulation, see metric-control.js). Read-only: opens dialogs/menus, never downloads.
const { chromium, DEVICES, measure } = require('./lib');
(async () => {
  const b = await chromium.launch();
  for (const dev of ['android360', 'pixel7']) for (const org of ['zika', 'cchf']) {
    const p = await (await b.newContext(DEVICES[dev])).newPage();
    const out = {};
    const snap = async (k) => { const m = await measure(p); out[k] = m.over ? `${m.sw}/${m.cw} ${m.offenders[0] || ''}` : 0; };
    await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 }); await snap('load');
    const clickText = async (re) => { const l = p.getByRole('button', { name: re }).first(); await l.evaluate(e => e.click()); await p.waitForTimeout(800); };
    try { await clickText(/modify search query/i); await snap('drawer');
      const cb = p.locator('input[id^="headlessui-combobox-input"]:visible').first();
      if (await cb.count()) { await cb.tap(); await p.waitForTimeout(600); await snap('combobox'); }
      await p.keyboard.press('Escape'); await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle' }); } catch (e) { out.drawerErr = String(e).slice(0, 80); }
    try { await clickText(/download all entries/i); await snap('downloadDialog'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); } catch (e) { out.dlErr = String(e).slice(0, 80); }
    try { await clickText(/customize columns/i); await snap('columns'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); } catch (e) { out.colErr = String(e).slice(0, 80); }
    try { await clickText(/^tools/i); await snap('tools'); await p.keyboard.press('Escape'); } catch (e) { out.toolsErr = String(e).slice(0, 80); }
    console.log(JSON.stringify({ dev, org, ...out }));
    await p.context().close();
  }
  await b.close();
})();
