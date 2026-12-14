// Usage: node repro-details.js  (run from workdir; requires playwright resolvable)
const { chromium, devices } = require('playwright');
const URL = 'https://pathoplexus.org/seq/PP_0081VV4.3';
const configs = {
  pixel7: { ...devices['Pixel 7'] },
  iphone13: { ...devices['iPhone 13'] },
  small360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
const measure = (p, label) => p.evaluate((label) => {
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width) }; };
  const ul = document.querySelector('[data-testid="metadata-download-dropdown"]')?.parentElement?.querySelector('ul');
  const menus = [...document.querySelectorAll('[role="menu"]')].map(m => ({ rect: rect(m), pos: getComputedStyle(m).position }));
  const wide = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1)
     .slice(0, 6).map(e => `${e.tagName}.${(e.className && e.className.baseVal === undefined ? e.className : '').toString().slice(0,60)} r=${Math.round(e.getBoundingClientRect().right)}`);
  return { label, innerWidth, docScrollW: document.documentElement.scrollWidth, scale: visualViewport.scale,
    downloadUl: rect(ul), downloadUlVisible: ul ? getComputedStyle(ul).visibility : null, menus, wideElements: wide };
}, label);
(async () => {
  const b = await chromium.launch();
  for (const [name, cfg] of Object.entries(configs)) {
    const ctx = await b.newContext(cfg);
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    console.log(JSON.stringify(await measure(p, name + ' loaded')));
    await p.screenshot({ path: `shots/details-${name}-loaded.png`, fullPage: false });
    // Open the INSDC link-with-menu (tap the arrow button next to the accession)
    const insdcBtn = p.locator('a[href*="ncbi"], button:has(svg)').filter({ hasText: /^\S*$/ }).first();
    const menuTriggers = p.locator('[data-testid="metadata-download-dropdown"]'); // placeholder for count
    const linkMenu = p.locator('div.relative.inline-block.text-left').first();
    if (await linkMenu.count()) {
      const btn = linkMenu.locator('button').first();
      await btn.scrollIntoViewIfNeeded();
      await btn.tap().catch(e => console.log('tap failed', e.message));
      await p.waitForTimeout(400);
      console.log(JSON.stringify(await measure(p, name + ' after tap on INSDC menu')));
      await p.screenshot({ path: `shots/details-${name}-insdc-menu.png` });
      await p.keyboard.press('Escape');
    } else console.log(name, 'no linkWithMenu found');
    // Download dropdown: tap the mobile download icon (focuses tabIndex=0 span)
    const dl = p.locator('span[tabindex="0"]:has(svg)').filter({ has: p.locator('svg') });
    const mobileDl = p.locator('.sm\\:hidden[tabindex="0"]').first();
    if (await mobileDl.count()) {
      await mobileDl.scrollIntoViewIfNeeded();
      await mobileDl.tap().catch(e => console.log('tap failed', e.message));
      await p.waitForTimeout(400);
      console.log(JSON.stringify(await measure(p, name + ' after tap on download icon')));
      await p.screenshot({ path: `shots/details-${name}-download-menu.png` });
    }
    await ctx.close();
  }
  await b.close();
})();
