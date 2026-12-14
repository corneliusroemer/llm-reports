const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle', timeout: 90000 });
  const state = () => p.evaluate(() => {
    const f = [...document.querySelectorAll('h2')].find(h => h.innerText.trim()==='Search query');
    let panel = null; let el = f; while (el) { const m = el.className && el.className.toString().match(/translate-y-\S+/); if (m) { panel = m[0]; break; } el = el.parentElement; }
    return { panel, headingTop: f && Math.round(f.getBoundingClientRect().top) };
  });
  console.log('before', JSON.stringify(await state()));
  await p.getByRole('button', { name: /Modify search query/ }).first().tap();
  await p.waitForTimeout(800);
  console.log('after', JSON.stringify(await state()));
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
