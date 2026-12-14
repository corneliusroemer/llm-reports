// Customize columns, Tools menu, link-out data-use modal, search docs dialog. Never clicks any link-out or download.
const { open, docState, dialogState } = require('./lib.js');
const dev = process.argv[2] || 'pixel412';
const org = process.argv[3] || 'zika';
const log = (...a) => console.log(...a);
const brief = (st) => st.map(d => ({ t: d.title, panel: d.panel, scroller: d.scrollerScroll, close: d.closeBtn, small: d.smallCount, smallSample: d.small.slice(0, 4), clipped: d.clippedCount, clippedSample: d.clipped.slice(0, 3), smallFont: d.smallFont }));
(async () => {
  const { browser, page } = await open(dev);
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  // ---- Customize columns
  await page.getByRole('button', { name: 'Customize columns' }).first().evaluate(el => el.click());
  await page.waitForTimeout(500);
  let st = await dialogState(page);
  log('COLS', JSON.stringify(brief(st)));
  log('COLS doc', JSON.stringify(await docState(page)));
  await page.screenshot({ path: `shots/${dev}-${org}-cols.png` });
  // scroll the inner list to its end and check whether Close is reachable there
  const inner = await page.evaluate(() => { const l = [...document.querySelectorAll('[role=dialog] .overflow-y-auto')].find(e => e.className.includes('max-h-[60vh]')); if (!l) return null; l.scrollTop = l.scrollHeight; const b = [...l.querySelectorAll('button')].find(x => x.textContent.trim() === 'Close'); const r = b.getBoundingClientRect(); return { ch: l.clientHeight, sh: l.scrollHeight, closeTop: Math.round(r.top), closeBottom: Math.round(r.bottom), vh: innerHeight }; });
  log('COLS inner list end', JSON.stringify(inner));
  await page.screenshot({ path: `shots/${dev}-${org}-cols-end.png` });
  // overlay: scroll to bottom, then measure the outer Close X at top
  await page.evaluate(() => { const o = [...document.querySelectorAll('[role=dialog] .overflow-y-auto')].find(e => e.className.includes('fixed')); if (o) o.scrollTop = 0; });
  // close via X
  const xs = await dialogState(page);
  const xRect = xs[0] && xs[0].closeBtn;
  log('COLS X rect', JSON.stringify(xRect));
  await page.evaluate(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.querySelector('.sr-only') && x.textContent.trim() === 'Close'); b && b.click(); });
  await page.waitForTimeout(400);
  log('COLS closed via X:', (await dialogState(page)).filter(d => d.title.includes('Customize')).length === 0);

  // ---- Tools menu
  await page.getByRole('button', { name: /^Tools/ }).first().evaluate(el => el.click());
  await page.waitForTimeout(500);
  const menu = await page.evaluate(() => {
    const m = document.querySelector('[role="menu"]');
    if (!m) return null;
    const r = m.getBoundingClientRect();
    const items = [...m.querySelectorAll('[role="menuitem"], button')].map(b => { const br = b.getBoundingClientRect(); return { t: b.textContent.trim().slice(0, 50), h: Math.round(br.height), l: Math.round(br.left), r: Math.round(br.right) }; });
    return { rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }, innerWidth, items, heading: m.textContent.slice(0, 80) };
  });
  log('TOOLS menu', JSON.stringify(menu));
  log('TOOLS doc', JSON.stringify(await docState(page)));
  await page.screenshot({ path: `shots/${dev}-${org}-tools.png` });
  // ---- link-out data-use modal: open via the first menu item only if pathoplexus has data use terms (confirm dialog may appear for big counts)
  page.on('dialog', d => d.dismiss());
  const firstItem = page.locator('[role="menu"] button').first();
  if (process.env.LINKOUT === "1" && await firstItem.count()) {
    const name = await firstItem.textContent();
    log('TOOLS first item', name.trim());
    await firstItem.evaluate(el => el.click()); // opens the data-use modal (no external URL until a choice is made)
    await page.waitForTimeout(500);
    const ds = await dialogState(page);
    log('LINKOUT modal', JSON.stringify(brief(ds)));
    log('LINKOUT doc', JSON.stringify(await docState(page)));
    await page.screenshot({ path: `shots/${dev}-${org}-linkout-modal.png` });
    // close with the X, not with a choice
    await page.evaluate(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.querySelector('.sr-only') && x.textContent.trim() === 'Close'); b && b.click(); });
    await page.waitForTimeout(300);
    log('LINKOUT closed', (await dialogState(page)).length === 0);
  }
  await browser.close();
})().catch(e => { console.error('ERR', e.message.slice(0, 400)); process.exit(1); });
