// Repro: DropdownMenu (common/DropdownMenu.tsx) download menu inside the search-result preview modal
// (SeqPreviewModal.tsx:196-198, align='end', panelClassName 'w-52 -mr-4') on https://pathoplexus.org/zika/search
const { chromium, devices } = require('playwright');
const configs = {
  pixel7: { ...devices['Pixel 7'] },
  iphone13: { ...devices['iPhone 13'] },
  small360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
(async () => {
  const b = await chromium.launch();
  for (const [name, cfg] of Object.entries(configs)) {
    const p = await (await b.newContext(cfg)).newPage();
    await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    const row = p.locator('tbody tr td').nth(2);
    await row.tap().catch((e) => console.log(name, 'row tap failed', e.message.split('\n')[0]));
    await p.waitForTimeout(1200);
    const info = await p.evaluate(() => {
      const modal = document.querySelector('[role="dialog"]');
      const btn = modal && [...modal.querySelectorAll('button')].find((x) => /download/i.test(x.textContent || '') || x.querySelector('svg'));
      return { modal: !!modal, btnCount: modal ? modal.querySelectorAll('button').length : 0, docScrollW: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(3) };
    });
    console.log(name, 'preview', JSON.stringify(info));
    // Tap the download trigger inside the dialog (last button with svg is the download icon in the dialog header/footer)
    const trig = p.locator('[role="dialog"] button').filter({ has: p.locator('svg') });
    const n = await trig.count();
    let opened = null;
    for (let i = 0; i < n; i++) {
      const el = trig.nth(i);
      const bb0 = await el.boundingBox();
      if (!bb0) continue;
      await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const bb = await el.boundingBox();
      await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2).catch(() => {});
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const menu = document.querySelector('[role="dialog"] ul.fixed, [role="dialog"] ul.absolute, [role="dialog"] ul[class*="panel"]') ;
        const ul = [...document.querySelectorAll('[role="dialog"] ul')].find((u) => u.textContent.includes('FASTA') || u.textContent.includes('metadata'));
        const rr = ul && ul.getBoundingClientRect();
        return { found: !!ul, rect: rr ? { l: Math.round(rr.left), r: Math.round(rr.right), w: Math.round(rr.width), pos: getComputedStyle(ul).position } : null,
          docScrollW: document.documentElement.scrollWidth, innerWidth, scale: +visualViewport.scale.toFixed(3) };
      });
      if (r.found) { opened = { i, ...r }; break; }
      await p.keyboard.press('Escape').catch(() => {});
    }
    console.log(name, 'download menu', JSON.stringify(opened));
    if (opened) await p.screenshot({ path: `shots/preview-download-${name}.png` });
    await p.context().close();
  }
  await b.close();
})();
