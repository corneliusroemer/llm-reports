// Interaction checks on header / sandwich menu / organism switcher / accession box. Read-only (no submit, no login).
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'https://pathoplexus.org';
const VPS = [
  { name: '360', viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: '412', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 },
];
const DIR = __dirname;
const log = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch();
  for (const vp of VPS) {
    const ctx = await b.newContext(vp);
    const p = await ctx.newPage();
    await p.goto(BASE + '/zika', { waitUntil: 'networkidle' });
    log(`== ${vp.name} final URL: ${p.url()}`);
    const st = () => p.evaluate(() => {
      const menu = [...document.querySelectorAll('div.fixed.top-0.right-0')][0];
      const r = menu && menu.getBoundingClientRect();
      const inner = menu && menu.querySelector('.overflow-y-auto');
      return {
        scrollW: document.documentElement.scrollWidth, innerW: innerWidth, scale: visualViewport.scale,
        bodyOverflow: document.body.style.overflow, scrollY: Math.round(scrollY),
        panel: r && { left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), top: Math.round(r.top) },
        panelInnerScrollable: inner && { sh: inner.scrollHeight, ch: inner.clientHeight },
      };
    });
    // hamburger tap target
    const hb = p.getByRole('button', { name: 'Open main menu' });
    log('hamburger box', JSON.stringify(await hb.boundingBox()));
    log('closed', JSON.stringify(await st()));
    await hb.tap(); await p.waitForTimeout(450);
    log('open', JSON.stringify(await st()));
    await p.screenshot({ path: `${DIR}/${vp.name}-menu-open.png` });
    // try scrolling the page behind the open menu
    await p.mouse.move(30, 400);
    await p.mouse.wheel(0, 600); await p.waitForTimeout(400);
    log('after wheel over overlay (page scrollY should stay 0)', JSON.stringify(await st()));
    // wheel inside the panel: does the panel scroll and does the page move?
    await p.mouse.move(vp.viewport.width - 60, 400);
    await p.mouse.wheel(0, 300); await p.waitForTimeout(400);
    log('after wheel inside panel', JSON.stringify(await st()));
    // tap sizes of menu links
    const links = await p.evaluate(() => {
      const menu = [...document.querySelectorAll('div.fixed.top-0.right-0')][0];
      return [...menu.querySelectorAll('a,button')].map(a => { const r = a.getBoundingClientRect(); return [(a.textContent.trim()||a.getAttribute('aria-label')||'').slice(0,28), Math.round(r.width), Math.round(r.height)]; });
    });
    log('menu tap targets', JSON.stringify(links));
    // accession search inside menu: font-size + focus (no submit)
    const inp = p.locator('input[data-testid="nav-accession-search-input"]:visible').first();
    log('accession input (visible in menu) font-size', await inp.evaluate(el => getComputedStyle(el).fontSize + ' type=' + el.type + ' box=' + JSON.stringify(el.getBoundingClientRect())).catch(e => 'n/a ' + e.message.slice(0,80)));
    await inp.tap().catch(e => log('tap input fail', e.message.slice(0,100)));
    await p.waitForTimeout(300);
    log('focused input', await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-testid')));
    await p.screenshot({ path: `${DIR}/${vp.name}-menu-accession-focus.png` });
    // close via overlay tap (right side, outside panel)
    await p.touchscreen.tap(20, 500).catch(()=>{}); await p.waitForTimeout(450);
    log('after overlay tap close', JSON.stringify(await st()));
    // reopen and close via X
    await hb.tap(); await p.waitForTimeout(400);
    log('reopened', JSON.stringify(await st()));
    await p.getByRole('button', { name: 'Close main menu' }).tap(); await p.waitForTimeout(450);
    log('after X close', JSON.stringify(await st()));
    // header accession search (outside menu)
    const acc = p.locator('button[aria-label="Open accession search"]:visible');
    if (await acc.count()) {
      log('header accession btn box', JSON.stringify(await acc.first().boundingBox()));
      await acc.first().tap(); await p.waitForTimeout(400);
      const hi = p.locator('input[data-testid="nav-accession-search-input"]:visible');
      log('header accession input visible count', await hi.count(), await hi.count() ? await hi.first().evaluate(el => getComputedStyle(el).fontSize) : '');
      await p.screenshot({ path: `${DIR}/${vp.name}-header-accession.png` });
    }
    // organism switcher (⇄ next to organism name) on header
    const orgBtn = p.locator('#organism-menu button:visible').first();
    log('organism-menu visible buttons', await p.locator('#organism-menu button:visible').count(), 'all', await p.locator('#organism-menu button').count());
    if (await orgBtn.count()) {
      log('organism switcher box', JSON.stringify(await orgBtn.boundingBox()));
      await orgBtn.tap(); await p.waitForTimeout(400);
      const dd = await p.evaluate(() => { const m = document.querySelector('#organism-menu [role="menu"], #organism-menu + div, [data-headlessui-state] [role="menu"]'); const items = [...document.querySelectorAll('#organism-menu ~ *, [role="menu"]')]; const r = items.map(x => x.getBoundingClientRect()).filter(r => r.width > 0 && r.height>0); return r.map(r => ({ l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) })); });
      log('organism dropdown rects', JSON.stringify(dd), 'scrollW', await p.evaluate(() => document.documentElement.scrollWidth), 'inner', await p.evaluate(() => innerWidth));
      await p.screenshot({ path: `${DIR}/${vp.name}-organism-switcher.png` });
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    } else log('no #organism-menu button found');
    // Browse data / top-level nav items in header
    const hdr = await p.evaluate(() => [...document.querySelectorAll('header a, header button, nav a, nav button')].filter(e=>e.getBoundingClientRect().width>0).map(e => [e.textContent.trim().slice(0,25), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().right)]));
    log('header visible items', JSON.stringify(hdr));
    await ctx.close();
  }
  await b.close();
})();
