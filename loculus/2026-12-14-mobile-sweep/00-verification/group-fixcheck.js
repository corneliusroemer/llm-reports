// /group/2080: find why the "Cumulative submissions" card is wider than the screen, and test fixes live.
const { chromium, DEVICES, measure } = require('./lib');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(DEVICES.android360)).newPage();
  const load = async () => { await p.goto('https://pathoplexus.org/group/2080', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); };
  await load();
  const info = await p.evaluate(() => {
    const card = [...document.querySelectorAll('div.max-w-2xl')].find(d => /Cumulative/.test(d.textContent));
    const chain = []; for (let a = card; a && a !== document.body; a = a.parentElement) { const r = a.getBoundingClientRect(); const cs = getComputedStyle(a); chain.push(`${a.tagName}.${String(a.className).slice(0, 60)} [${Math.round(r.left)}..${Math.round(r.right)}] disp=${cs.display} minW=${cs.minWidth}`); }
    const cv = card.querySelector('canvas'); const cr = cv && cv.getBoundingClientRect();
    return { chain, canvas: cv && { w: Math.round(cr.width), attrW: cv.width, style: cv.getAttribute('style') } };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('baseline', (await measure(p)).sw);
  await p.evaluate(() => { const card = [...document.querySelectorAll('div.max-w-2xl')].find(d => /Cumulative/.test(d.textContent)); card.style.paddingLeft = card.style.paddingRight = '1rem'; });
  await p.waitForTimeout(800); console.log('px-4 on card', (await measure(p)).sw);
  await load();
  await p.evaluate(() => { const card = [...document.querySelectorAll('div.max-w-2xl')].find(d => /Cumulative/.test(d.textContent)); card.style.minWidth = '0'; card.parentElement.style.minWidth = '0'; });
  await p.waitForTimeout(800); console.log('min-w-0 card+parent', (await measure(p)).sw);
  for (const pad of [null, '1rem']) {
    await load();
    await p.evaluate((pad) => { const card = [...document.querySelectorAll('div.max-w-2xl')].find(d => /Cumulative/.test(d.textContent)); card.style.width = '100%'; card.style.alignSelf = 'stretch'; if (pad) card.style.paddingLeft = card.style.paddingRight = pad; window.dispatchEvent(new Event('resize')); }, pad);
    await p.waitForTimeout(1200); const m = await measure(p);
    const cw = await p.evaluate(() => Math.round(document.querySelector('canvas').getBoundingClientRect().width));
    console.log('w-full' + (pad ? ' + px-4' : ''), m.sw, 'canvas', cw);
  }
  await b.close();
})();
