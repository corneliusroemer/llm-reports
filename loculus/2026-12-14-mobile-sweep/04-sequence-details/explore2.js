const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto(process.argv[2], { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const btns = await p.evaluate(() => [...document.querySelectorAll('button,[role=tab],a,select,[role=button]')].map(b => {
    const r = b.getBoundingClientRect();
    return `${b.tagName}|${(b.textContent||'').trim().replace(/\s+/g,' ').slice(0,70)}|${Math.round(r.left)},${Math.round(r.top+scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}|fs=${getComputedStyle(b).fontSize}`;
  }).filter(s=>!s.includes('|Pathoplexus|') ));
  console.log(btns.slice(40).join('\n'));
  await b.close();
})();
