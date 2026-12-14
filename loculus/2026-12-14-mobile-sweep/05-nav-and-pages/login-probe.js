// Opens the login page only (no credentials entered, nothing submitted). Records where it lands and overflow.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const w of [360, 390, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto('https://pathoplexus.org/auth/login?returnTo=%2F', { waitUntil: 'networkidle', timeout: 45000 }).catch(e => console.log('goto err', e.message.slice(0,120)));
    await p.waitForTimeout(1000);
    const info = await p.evaluate(() => {
      const iw = innerWidth;
      const wide = [...document.querySelectorAll('*')].map(el => ({ el, r: el.getBoundingClientRect() })).filter(x => x.r.right > iw + 1 && x.r.width > 0)
        .slice(0, 6).map(x => `${x.el.tagName.toLowerCase()}#${x.el.id||''}.${String(x.el.className).slice(0,60)} l=${Math.round(x.r.left)} r=${Math.round(x.r.right)} w=${Math.round(x.r.width)}`);
      return { url: location.href, host: location.host, scrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, innerW: iw,
        htmlOverflowX: getComputedStyle(document.documentElement).overflowX, bodyOverflowX: getComputedStyle(document.body).overflowX, wide,
        inputs: [...document.querySelectorAll('input')].map(i => `${i.name||i.id||i.type}:${getComputedStyle(i).fontSize}`), title: document.title };
    });
    console.log(w, JSON.stringify(info, null, 1));
    await p.screenshot({ path: `${__dirname}/login-${w}.png`, fullPage: false });
    await ctx.close();
  }
  await b.close();
})();
