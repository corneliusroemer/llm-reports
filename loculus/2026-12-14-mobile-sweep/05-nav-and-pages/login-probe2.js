// Keycloak login page (authentication.pathoplexus.org): find the element forcing the layout viewport wider than the device. Nothing is typed or submitted.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto('https://pathoplexus.org/auth/login?returnTo=%2F', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(800);
    const info = await p.evaluate((w) => {
      const rows = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > w + 0.5) rows.push({ t: el.tagName.toLowerCase(), id: el.id, cls: String(el.className).slice(0, 90), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), minW: getComputedStyle(el).minWidth });
      }
      const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).minWidth + '/' + getComputedStyle(e).width : null; };
      return { requested: w, innerW: innerWidth, scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, n: rows.length, first: rows.slice(0, 8), meta: document.querySelector('meta[name=viewport]')?.content,
        kcContainer: cs('#kc-container-wrapper'), kcContent: cs('#kc-content-wrapper'), kcLogin: cs('#kc-form-wrapper') , kcCard: cs('.card-pf') };
    }, w);
    console.log(JSON.stringify(info, null, 1));
    await p.screenshot({ path: `${__dirname}/login-${w}-kc.png` });
    await ctx.close();
  }
  await b.close();
})();
