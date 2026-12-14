// Interaction checks for findings 04/06 (INSDC menu), 02 F2 + 06 I3 (search-form tooltips), metadata table sibling.
const { chromium, DEVICES, measure } = require('./lib');
const log = (o) => console.log(JSON.stringify(o));
(async () => {
  const b = await chromium.launch();
  const which = process.argv[2] || 'all';

  if (which === 'all' || which === 'insdc') for (const dev of ['android360', 'iphone13', 'pixel7']) {
    for (const acc of ['PP_0081VV4.3', 'PP_000PTZV.3', 'PP_000SPJP.1']) {
      const ctx = await b.newContext(DEVICES[dev]); const p = await ctx.newPage();
      await p.goto('https://pathoplexus.org/seq/' + acc, { waitUntil: 'networkidle', timeout: 60000 });
      const btns = p.locator('button[aria-haspopup="menu"]');
      const n = await btns.count();
      const res = [];
      for (let i = 0; i < n; i++) {
        const bt = btns.nth(i);
        if (!(await bt.isVisible())) continue;
        await bt.scrollIntoViewIfNeeded(); await bt.tap(); await p.waitForTimeout(400);
        const panel = await p.evaluate(() => { const m = document.querySelector('[role=menu]'); if (!m) return null; const r = m.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
        const m = await measure(p);
        res.push({ i, panel, sw: m.sw, cw: m.cw, scale: m.scale });
        if (dev === 'pixel7' && acc === 'PP_0081VV4.3' && i === 0) await p.screenshot({ path: 'shots/insdc-menu-open-pixel7.png' });
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      }
      log({ check: 'insdc-menu', dev, acc, menus: res, after: (await measure(p)).sw });
      await ctx.close();
    }
  }

  if (which === 'all' || which === 'tooltips') {
    // desktop: do the search-form info tooltips render on hover at all? (06 I3)
    const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage();
    await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 60000 });
    await p.waitForTimeout(1500);
    for (const sel of ['[data-tooltip-id^="strict-tooltip"]', 'span[data-tooltip-id]:not([data-tooltip-id="table-tip"])']) {
      const el = p.locator(sel).first();
      const cnt = await p.locator(sel).count();
      if (!cnt) { log({ check: 'desktop-hover', sel, cnt }); continue; }
      await el.scrollIntoViewIfNeeded(); await el.hover(); await p.waitForTimeout(700);
      const shown = await p.evaluate(() => [...document.querySelectorAll('.react-tooltip')].filter(t => getComputedStyle(t).opacity !== '0').map(t => t.textContent.slice(0, 50)));
      log({ check: 'desktop-hover', sel, cnt, id: await el.getAttribute('data-tooltip-id'), shown });
      await p.mouse.move(5, 5); await p.waitForTimeout(400);
    }
    await ctx.close();

    // mobile: tap the "strict" label in the drawer (02 F2)
    for (const dev of ['pixel7', 'android360']) {
      const c2 = await b.newContext(DEVICES[dev]); const q = await c2.newPage();
      await q.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 60000 });
      await q.getByRole('button', { name: /modify search query/i }).tap(); await q.waitForTimeout(800);
      const lab = q.locator('label[data-tooltip-id^="strict-tooltip"]').first();
      await lab.scrollIntoViewIfNeeded();
      const before = await lab.locator('input').isChecked();
      await lab.tap(); await q.waitForTimeout(700);
      const after = await lab.locator('input').isChecked();
      const shown = await q.evaluate(() => [...document.querySelectorAll('.react-tooltip')].map(t => ({ op: getComputedStyle(t).opacity, txt: t.textContent.slice(0, 40) })));
      const help = q.locator('span[data-tooltip-id]:not([data-tooltip-id="table-tip"])').first();
      let helpShown = null;
      if (await help.count()) { await help.scrollIntoViewIfNeeded(); await help.tap(); await q.waitForTimeout(700);
        helpShown = await q.evaluate(() => [...document.querySelectorAll('.react-tooltip')].map(t => ({ op: getComputedStyle(t).opacity, txt: t.textContent.slice(0, 40) }))); }
      log({ check: 'mobile-strict-label', dev, before, after, tooltipAfterLabelTap: shown, helpIconTap: helpShown });
      await c2.close();
    }
  }

  if (which === 'all' || which === 'metatable') for (const dev of ['android360', 'pixel7']) {
    for (const url of ['https://pathoplexus.org/docs/concepts/metadataformat?organism=zika', 'https://pathoplexus.org/zika/submission/metadataformat', 'https://pathoplexus.org/docs/how-to/upload-sequences']) {
      const ctx = await b.newContext(DEVICES[dev]); const p = await ctx.newPage();
      await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(1200);
      const m = await measure(p);
      log({ check: 'metatable', dev, url, final: p.url().slice(0, 80), sw: m.sw, cw: m.cw, off: m.offenders.slice(0, 2) });
      if (dev === 'android360' && m.over > 0) await p.screenshot({ path: `shots/metatable-${url.split('/').slice(-1)[0].replace(/[^a-z0-9]+/gi, '_')}-360.png` });
      await ctx.close();
    }
  }
  await b.close();
})();
