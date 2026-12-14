const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await p.goto('https://pathoplexus.org/zika/search', { waitUntil: 'networkidle' });
  await p.waitForSelector('[data-testid="sequence-row"]', { timeout: 30000 });
  await p.getByRole('button', { name: 'Customize columns' }).tap();
  await p.waitForTimeout(600);
  console.log(JSON.stringify(await p.evaluate(() => {
    const labs = [...document.querySelectorAll('[role=dialog] label')].slice(0, 4);
    const sz = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
    const cb = document.querySelector('[role=dialog] input[type=checkbox]');
    return { labelSizes: labs.map(l => ({ t: l.textContent.trim().slice(0, 25), size: sz(l) })), checkbox: sz(cb), selectAll: sz([...document.querySelectorAll('[role=dialog] button')].find(b => b.textContent.trim() === 'Select all')) };
  })));
  await b.close();
})().catch(e => { console.error('ERR', e.message.split('\n')[0]); process.exit(1); });
