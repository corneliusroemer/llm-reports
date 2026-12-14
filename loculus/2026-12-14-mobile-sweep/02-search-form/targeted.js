// Usage: node targeted.js <org> <device>. Read-only; types into search inputs but never submits.
const { chromium, devices } = require('playwright');
const [org, devLabel] = process.argv.slice(2);
const DEV = { pixel7: devices['Pixel 7'], iphone13: devices['iPhone 13'], android360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent } };
const log = (k, v) => console.log(k, JSON.stringify(v));
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext(DEV[devLabel])).newPage();
  await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 90000 });
  await p.getByRole('button', { name: 'Modify search query' }).tap(); await p.waitForTimeout(700);
  // open every <details> in the drawer so collapsed segment sections are testable
  await p.evaluate(() => document.querySelectorAll('.offCanvasTransform details').forEach(d => d.open = true));
  await p.waitForTimeout(200);
  // A. rsuite date pickers: tap the first date input and measure popup
  const dateInputs = p.locator('.offCanvasTransform .rs-picker input');
  const n = await dateInputs.count();
  log('date_toggles', n);
  for (let i = 0; i < Math.min(n, 2); i++) {
    const t = dateInputs.nth(i);
    await t.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
    const cls = await t.evaluate(e => e.className.slice(0, 80));
    await t.tap({ timeout: 3000 }).catch(e => log('date_tap_err', e.message.split('\n')[0]));
    await p.waitForTimeout(700);
    const pop = await p.evaluate(() => {
      const el = document.querySelector('.rs-picker-popup, .rs-picker-daterange-menu, .rs-picker-menu');
      if (!el) return { popup: false, rsInputs: document.querySelectorAll('.rs-picker-popup').length };
      const r = el.getBoundingClientRect();
      const btns = [...el.querySelectorAll('button')].map(x => { const q = x.getBoundingClientRect(); return `${Math.round(q.width)}x${Math.round(q.height)}`; }).slice(0, 6);
      return { popup: true, cls: el.className.slice(0, 80), rect: [r.left, r.right, r.top, r.bottom].map(Math.round), vw: innerWidth, beyond: r.right > innerWidth || r.left < 0, docW: document.documentElement.scrollWidth, cellSizes: btns, fontSizes: [...new Set([...el.querySelectorAll('*')].slice(0,200).map(x=>getComputedStyle(x).fontSize))].slice(0,6) };
    });
    log('date_popup_' + i + ' ' + cls, pop);
    await p.screenshot({ path: `${org}-${devLabel}-date${i}.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }
  // B. Mutation search: type a mutation and look at the option list
  const mut = p.locator('.offCanvasTransform input[id^="mutField"], .offCanvasTransform input[id*="mutField"]');
  const mn = await mut.count();
  log('mutation_inputs', mn);
  for (let i = 0; i < Math.min(mn, 3); i++) {
    const m = mut.nth(i);
    await m.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
    const id = await m.getAttribute('id');
    const fs = await m.evaluate(e => getComputedStyle(e).fontSize);
    await m.tap({ timeout: 3000 }).catch(e => log('mut_tap_err', e.message.split('\n')[0]));
    await p.keyboard.type('S:A123T', { delay: 30 }); await p.waitForTimeout(700);
    const lb = await p.evaluate(() => { const l = document.querySelector('[role=listbox]'); if (!l) return null; const r = l.getBoundingClientRect(); return { rect: [r.left, r.right, r.top, r.bottom].map(Math.round), vw: innerWidth, beyond: r.right > innerWidth || r.left < 0, opts: l.querySelectorAll('[role=option]').length, optText: [...l.querySelectorAll('[role=option]')].map(o => o.textContent.trim()).slice(0,2), docW: document.documentElement.scrollWidth }; });
    log('mut_' + i + ' ' + id + ' fs=' + fs, lb);
    if (i === 0) await p.screenshot({ path: `${org}-${devLabel}-mutation.png` });
    await p.keyboard.press('Escape'); await p.keyboard.press('Control+a'); await p.keyboard.press('Backspace'); await p.waitForTimeout(200);
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(200);
  }
  // C. Multi-field search info icon: retry tap with waiting
  const info = p.locator('.offCanvasTransform span[data-tooltip-id]:not(label span)').first();
  if (await info.count()) {
    await info.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    const bb = await info.boundingBox();
    const hit = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + ' ' + (e.getAttribute('data-tooltip-id') || e.closest('[data-tooltip-id]')?.getAttribute('data-tooltip-id') || '') : null; }, [bb.x + bb.width / 2, bb.y + bb.height / 2]);
    log('info_icon_box_hit', { bb: [bb.x, bb.y, bb.width, bb.height].map(Math.round), hit });
    await info.tap({ timeout: 3000 }).catch(e => log('info_tap_err', e.message.split('\n')[0]));
    await p.waitForTimeout(900);
    const idAttr = await info.getAttribute('data-tooltip-id');
    for (const step of ['after_tap_1', 'after_tap_2']) {
      const tt = await p.evaluate((id) => { const e = document.getElementById(id); if (!e) return { exists: false, roleTooltip: document.querySelectorAll('[role=tooltip]').length }; const r = e.getBoundingClientRect(); return { exists: true, display: getComputedStyle(e).opacity + '/' + getComputedStyle(e).display, rect: [r.left, r.right, r.top, r.bottom].map(Math.round), text: e.textContent.slice(0, 40) }; }, idAttr);
      log('info_tooltip_' + step, tt);
      await info.tap({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700);
    }
    await p.screenshot({ path: `${org}-${devLabel}-info.png` });
  } else log('info_icon', 'none');
  await b.close();
})().catch(e => { console.error('ERR', e.stack.slice(0, 500)); process.exit(1); });
