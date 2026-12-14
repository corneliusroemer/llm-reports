const { open, BASE, IPHONE_UA } = require('./lib.js');
(async () => {
  for (const path of ['/', '/docs/how-to/upload-sequences', '/seq/PP_0081VV4.3']) {
    const { browser, page } = await open({ w: 320, h: 568, mobile: true, touch: true, dsf: 2, ua: IPHONE_UA });
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth;
      const out = [];
      for (const el of document.body.querySelectorAll('*')) {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.right <= cw + 1) continue;
        let fixed = false, clipped = false;
        for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.position === 'fixed') fixed = true; if (a !== el && /(auto|scroll|hidden|clip)/.test(cs.overflowX)) clipped = true; }
        if (fixed || clipped) continue;
        // keep only the outermost-offending elements (parent not also offending)
        if (el.parentElement && el.parentElement.getBoundingClientRect().right > cw + 1) continue;
        out.push({ tag: el.tagName, cls: String(el.className).slice(0, 90), right: Math.round(b.right), w: Math.round(b.width), text: el.textContent.trim().slice(0, 50) });
      }
      return { cw, sw: document.documentElement.scrollWidth, out: out.slice(0, 6) };
    });
    console.log(path, JSON.stringify(r, null, 1));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
