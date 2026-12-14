// Keycloak login page (+20px): which CSS rule puts #kc-info at left:-20? Read-only, no typing.
const { chromium, DEVICES, measure } = require('./lib');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(DEVICES.android360)).newPage();
  await p.goto('https://pathoplexus.org/auth/login?returnTo=%2F', { waitUntil: 'networkidle' });
  const r = await p.evaluate(() => {
    const el = document.querySelector('#kc-info'); const cs = getComputedStyle(el);
    const rules = [];
    for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; }
      const walk = (list, media) => { for (const ru of list) { if (ru.cssRules && !ru.selectorText) walk(ru.cssRules, ru.conditionText || media); else if (ru.selectorText && el.matches(ru.selectorText) && /margin|padding|width/.test(ru.style.cssText)) rules.push(`${(sh.href || 'inline').split('/').pop()} ${media ? '@media ' + media + ' ' : ''}${ru.selectorText} { ${ru.style.cssText} }`); } };
      walk(rs, null); }
    return { margin: cs.margin, padding: cs.padding, width: cs.width, parentPadding: getComputedStyle(el.parentElement).padding, parent: el.parentElement.id || el.parentElement.className, rules };
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('baseline', (await measure(p)).sw);
  await p.evaluate(() => { document.querySelector('#kc-info').style.marginLeft = document.querySelector('#kc-info').style.marginRight = '0'; });
  console.log('margin 0 on #kc-info', (await measure(p)).sw);
  await b.close();
})();
