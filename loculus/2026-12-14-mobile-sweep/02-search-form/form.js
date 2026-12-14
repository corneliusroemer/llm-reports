// Usage: node form.js <org> <device>  (device: pixel7 | iphone13 | android360). Read-only: never submits or saves.
const { chromium, devices } = require('playwright');
const [org, devLabel] = process.argv.slice(2);
const DEVICES = {
  pixel7: devices['Pixel 7'],
  iphone13: devices['iPhone 13'],
  android360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
};
const tag = `${org}-${devLabel}`;
const out = {};
const log = (k, v) => { out[k] = v; console.log(k, JSON.stringify(v)); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(DEVICES[devLabel]);
  const p = await ctx.newPage();
  const pageErrors = []; p.on('pageerror', e => pageErrors.push(e.message));
  await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 90000 });
  const docState = () => p.evaluate(() => ({ docW: document.documentElement.scrollWidth, innerW: innerWidth, scale: +visualViewport.scale.toFixed(3) }));
  const openDrawer = async () => {
    const open = await p.evaluate(() => document.querySelector('.offCanvasTransform').classList.contains('translate-y-0'));
    if (!open) { await p.getByRole('button', { name: 'Modify search query' }).tap(); await p.waitForTimeout(600); }
  };
  // Close by tapping the static "Search query" heading inside the drawer (tapping the overlay also works but is above drawer top)
  const closeHeading = () => p.evaluate(() => { document.querySelector('.offCanvasTransform h2')?.click(); });
  await openDrawer();
  log('drawer_open', await docState());

  // 1. Every visible control: font size and width
  const controls = await p.evaluate(() => {
    const d = document.querySelector('.offCanvasTransform');
    return [...d.querySelectorAll('input,select,textarea')].filter(e => e.getBoundingClientRect().width > 0).map((e, i) => {
      const r = e.getBoundingClientRect();
      return { i, tag: e.tagName, type: e.type, role: e.getAttribute('role'), label: e.getAttribute('aria-label') || e.closest('div.relative,div.flex')?.querySelector('label,h3')?.textContent?.trim().slice(0,40) || '', fs: getComputedStyle(e).fontSize, w: Math.round(r.width), right: Math.round(r.right), id: e.id.slice(0,40) };
    });
  });
  log('controls', { total: controls.length, under16: controls.filter(c => parseFloat(c.fs) < 16).length, over16: controls.filter(c => parseFloat(c.fs) >= 16 && !['checkbox','radio'].includes(c.type)).length,
    maxRight: Math.max(...controls.map(c => c.right)), list: controls.filter(c => !['checkbox','radio'].includes(c.type)).map(c => `${c.tag}/${c.type}/${c.role||''} ${c.fs} w${c.w} "${c.label}"`) });

  // 2. Comboboxes: open each, measure options list
  const comboCount = await p.locator('.offCanvasTransform input[role=combobox]').count();
  const combos = [];
  for (let i = 0; i < comboCount; i++) {
    await openDrawer();
    const inp = p.locator('.offCanvasTransform input[role=combobox]').nth(i);
    const label = await inp.evaluate(e => e.getAttribute('aria-label') || e.id);
    await inp.evaluate(e => e.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(150);
    try { await inp.tap({ timeout: 3000 }); } catch (e) { combos.push({ i, label, err: e.message.split('\n')[0].slice(0,100) }); continue; }
    await p.waitForTimeout(700);
    const m = await p.evaluate(() => {
      const lb = document.querySelector('[role=listbox]'); if (!lb) return { listbox: false };
      const r = lb.getBoundingClientRect(); const d = document.querySelector('.offCanvasTransform').getBoundingClientRect();
      const cs = getComputedStyle(lb);
      return { listbox: true, rect: [r.left, r.right, r.top, r.bottom].map(Math.round), beyondInnerW: r.right > innerWidth || r.left < 0, drawerRect: [d.left,d.right,d.top,d.bottom].map(Math.round), itemFs: lb.querySelector('[role=option]') && getComputedStyle(lb.querySelector('[role=option]')).fontSize, options: lb.querySelectorAll('[role=option]').length, longest: Math.max(0,...[...lb.querySelectorAll('[role=option]')].map(o => o.scrollWidth)), clientW: lb.clientWidth, scrollW: lb.scrollWidth, overflowY: cs.overflowY };
    });
    const ds = await docState();
    combos.push({ i, label, ...m, doc: ds });
    if (i < 3) await p.screenshot({ path: `${tag}-combo${i}.png` });
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press('Escape').catch(() => {});
    await p.waitForTimeout(200);
  }
  log('comboboxes', combos);

  // 3. Date pickers (rsuite)
  const pickers = await p.locator('.offCanvasTransform .rs-picker-toggle, .offCanvasTransform .rs-picker input').count();
  log('rsuite_picker_toggles', pickers);
  // 4. Info-icon tooltips (data-tooltip-id)
  const tipCount = await p.locator('.offCanvasTransform [data-tooltip-id]').count();
  const tips = [];
  for (let i = 0; i < tipCount; i++) {
    await openDrawer();
    const loc = p.locator('.offCanvasTransform [data-tooltip-id]').nth(i);
    const id = await loc.getAttribute('data-tooltip-id');
    await loc.evaluate(e => e.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(150);
    const bb = await loc.boundingBox();
    const tagName = await loc.evaluate(e => e.tagName);
    const cbBefore = await p.locator('.offCanvasTransform [data-tooltip-id]').nth(i).locator('input[type=checkbox]').evaluate(e => e.checked).catch(() => null);
    try { await loc.tap({ timeout: 3000 }); } catch (e) { tips.push({ i, id, err: e.message.split('\n')[0].slice(0,100) }); continue; }
    await p.waitForTimeout(500);
    const t = await p.evaluate((id) => { const tip = document.querySelector(`[id="${id}"]`); if (!tip) return { found: false }; const r = tip.getBoundingClientRect(); return { found: true, rect: [r.left, r.right, r.top, r.bottom].map(Math.round), vw: innerWidth, text: tip.textContent.slice(0, 60), clipped: getComputedStyle(tip).display }; }, id);
    const cbAfter = await p.locator('.offCanvasTransform [data-tooltip-id]').nth(i).locator('input[type=checkbox]').evaluate(e => e.checked).catch(() => null);
    const cbBox = await p.locator('.offCanvasTransform [data-tooltip-id]').nth(i).locator('input[type=checkbox]').boundingBox().catch(() => null);
    tips.push({ i, id, tagName, triggerBox: bb && [bb.x, bb.y, bb.width, bb.height].map(Math.round), tip: t, checkboxBefore: cbBefore, checkboxAfterTap: cbAfter, checkboxBox: cbBox && [cbBox.width, cbBox.height].map(Math.round), doc: await docState() });
    await p.screenshot({ path: `${tag}-tip${i}.png` });
    await p.evaluate(() => document.querySelector('.offCanvasTransform h2')?.click());
    await p.waitForTimeout(300);
  }
  log('tooltips', tips);

  // 5. Field selector modal and advanced options
  await openDrawer();
  await p.getByRole('button', { name: 'Add search fields' }).tap();
  await p.waitForTimeout(700);
  const dlg = await p.evaluate(() => { const pn = document.querySelector('[role=dialog] .overflow-hidden, [role=dialog] > div > div > div, [role=dialog]'); const r = document.querySelector('[role=dialog]')?.getBoundingClientRect(); const panel = document.querySelector('[role=dialog] [class*="DialogPanel"], [role=dialog] div.relative.transform'); const pr = panel && panel.getBoundingClientRect(); return { dialog: r && [r.left,r.right,r.top,r.bottom].map(Math.round), panel: pr && [pr.left,pr.right,pr.top,pr.bottom].map(Math.round), docW: document.documentElement.scrollWidth, innerW: innerWidth, scale: visualViewport.scale, closeBtn: !!document.querySelector('[role=dialog] button[class*="absolute right-2"]'), buttons: [...document.querySelectorAll('[role=dialog] button')].map(b => { const r=b.getBoundingClientRect(); return `${b.textContent.trim().slice(0,20)}@${Math.round(r.height)}h`; }).slice(0,12) }; });
  log('field_selector_modal', dlg);
  await p.screenshot({ path: `${tag}-fieldselector.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  log('field_selector_closed_by_escape', await p.locator('[role=dialog]').count() === 0);

  // 6. Advanced options modal (if present)
  await openDrawer();
  const adv = p.getByRole('button', { name: 'Advanced options' });
  if (await adv.count()) {
    await adv.tap(); await p.waitForTimeout(600);
    log('advanced_modal', await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); const r = d && d.getBoundingClientRect(); return { rect: r && [r.left,r.right,r.top,r.bottom].map(Math.round), docW: document.documentElement.scrollWidth, innerW: innerWidth, fonts: [...(d?.querySelectorAll('input,select,textarea,button') || [])].map(e => `${e.tagName}:${getComputedStyle(e).fontSize}:${Math.round(e.getBoundingClientRect().height)}h`).slice(0,12) }; }));
    await p.screenshot({ path: `${tag}-advanced.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  } else log('advanced_modal', 'no button');

  // 7. Final state
  log('final_doc', await docState());
  log('pageErrors', pageErrors.slice(0, 5));
  require('fs').writeFileSync(`${tag}.json`, JSON.stringify(out, null, 1));
  await b.close();
})().catch(e => { console.error('ERR', e.stack.slice(0, 600)); process.exit(1); });
