// Usage: node drawer.js <org> <deviceLabel>  -> writes <org>-<device>.json + screenshots
const { chromium, devices } = require('playwright');
const fs = require('fs');
const [org, devLabel] = process.argv.slice(2);
const DEVICES = {
  'pixel7': devices['Pixel 7'],
  'iphone13': devices['iPhone 13'],
  'android360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
};
const out = { org, device: devLabel, steps: {} };
const log = (k, v) => { out.steps[k] = v; console.log(k, JSON.stringify(v)); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(DEVICES[devLabel]);
  const p = await ctx.newPage();
  const pageErrors = []; p.on('pageerror', e => pageErrors.push(e.message));
  await p.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 90000 });
  const docState = () => p.evaluate(() => ({ docW: document.documentElement.scrollWidth, innerW: innerWidth, scale: visualViewport.scale, bodyOverflow: document.body.style.overflow }));
  log('closed', await docState());
  await p.getByRole('button', { name: 'Modify search query' }).tap();
  await p.waitForTimeout(800);
  log('opened', await docState());
  const drawer = await p.evaluate(() => {
    const d = document.querySelector('.offCanvasTransform'); const r = d.getBoundingClientRect();
    return { rect: [r.left, r.top, r.right, r.bottom].map(Math.round), scrollH: d.scrollHeight, clientH: d.clientHeight, scrollW: d.scrollWidth, clientW: d.clientWidth, cls: d.className.slice(0,120) };
  });
  log('drawer', drawer);
  await p.screenshot({ path: `${org}-${devLabel}-01-open.png` });
  // font sizes of all visible form controls in the drawer
  const fonts = await p.evaluate(() => {
    const d = document.querySelector('.offCanvasTransform');
    return [...d.querySelectorAll('input,select,textarea')].filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none').map(e => ({
      tag: e.tagName, type: e.getAttribute('type'), id: e.id, name: e.name || e.getAttribute('aria-label') || '', role: e.getAttribute('role'),
      ph: e.placeholder, fs: getComputedStyle(e).fontSize, rectW: Math.round(e.getBoundingClientRect().width), rectH: Math.round(e.getBoundingClientRect().height) }));
  });
  const small = fonts.filter(f => parseFloat(f.fs) < 16);
  log('controls_total', fonts.length);
  log('controls_under_16px', small);
  log('controls_16plus', fonts.filter(f => parseFloat(f.fs) >= 16).slice(0,10));
  // scroll test inside drawer
  const scrollTest = await p.evaluate(() => { const d = document.querySelector('.offCanvasTransform'); d.scrollTop = 99999; return { scrolledTo: d.scrollTop, max: d.scrollHeight - d.clientHeight }; });
  log('drawer_scroll_to_bottom', scrollTest);
  await p.screenshot({ path: `${org}-${devLabel}-02-scrolled-bottom.png` });
  await p.evaluate(() => { document.querySelector('.offCanvasTransform').scrollTop = 0; });
  // info icons / tooltips
  const tips = await p.evaluate(() => [...document.querySelectorAll('.offCanvasTransform [data-tooltip-id]')].map((e, i) => { const r = e.getBoundingClientRect(); return { i, id: e.getAttribute('data-tooltip-id'), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }));
  log('tooltip_triggers', tips);
  for (const t of tips.slice(0, 6)) {
    const loc = p.locator('.offCanvasTransform [data-tooltip-id]').nth(t.i);
    await loc.scrollIntoViewIfNeeded();
    await loc.tap({ force: true }).catch(e => log('tap_err_' + t.i, e.message.slice(0,120)));
    await p.waitForTimeout(500);
    const st = await p.evaluate((id) => { const tip = document.querySelector(`[id="${id}"]`) ; const pr = tip && tip.getBoundingClientRect(); return { found: !!tip, tipRect: pr ? [pr.left,pr.right,pr.top,pr.bottom].map(Math.round) : null, docW: document.documentElement.scrollWidth, innerW: innerWidth, scale: visualViewport.scale, text: tip ? tip.textContent.slice(0,80) : null }; }, t.id);
    log('tip_' + t.i + '_' + t.id, st);
    await p.screenshot({ path: `${org}-${devLabel}-03-tip${t.i}.png` });
    await p.mouse.click(5, 5).catch(() => {}); // dismiss (tap on overlay area)
    await p.waitForTimeout(300);
  }
  log('pageErrors', pageErrors.slice(0,5));
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
