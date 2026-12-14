// Repro: INSDC "linkWithMenu" on https://pathoplexus.org/seq/PP_0081VV4.3 (LinkWithMenuComponent.tsx:41).
// Measures document width before/after tapping the menu button, and after closing it.
const { chromium, devices } = require('playwright');
const URL = 'https://pathoplexus.org/seq/PP_0081VV4.3';
const configs = {
  pixel7: { ...devices['Pixel 7'] },
  iphone13: { ...devices['iPhone 13'] },
  small360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
const measure = (p, label) => p.evaluate((label) => {
  const offenders = [...document.querySelectorAll('body *')].filter((e) => {
    const cs = getComputedStyle(e);
    return cs.position !== 'fixed' && e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width > 0;
  }).slice(0, 4).map((e) => `${e.tagName} "${(e.textContent || '').trim().slice(0, 30)}" r=${Math.round(e.getBoundingClientRect().right)} pos=${getComputedStyle(e).position}`);
  const menu = document.querySelector('[role="menu"]');
  const mr = menu && menu.getBoundingClientRect();
  return { label, innerWidth, docScrollW: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(3),
    menu: mr ? { l: Math.round(mr.left), r: Math.round(mr.right), t: Math.round(mr.top), w: Math.round(mr.width) } : null, offenders };
}, label);
(async () => {
  const b = await chromium.launch();
  for (const [name, cfg] of Object.entries(configs)) {
    const p = await (await b.newContext(cfg)).newPage();
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    console.log(JSON.stringify(await measure(p, `${name} loaded`)));
    const trigger = p.locator('div.relative.inline-block.text-left').first();
    const btn = trigger.locator('button').first();
    await btn.scrollIntoViewIfNeeded();
    await btn.tap();
    await p.waitForTimeout(400);
    console.log(JSON.stringify(await measure(p, `${name} menu open after tap`)));
    await p.screenshot({ path: `shots/insdc-${name}-open.png` });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    console.log(JSON.stringify(await measure(p, `${name} after Escape`)));
  }
  await b.close();
})();
