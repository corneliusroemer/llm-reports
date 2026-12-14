// Search docs dialog (DisplaySearchDocs) opened from the mutation field help icon.
const { open, docState, dialogState } = require('./lib.js');
const dev = process.argv[2] || 'pixel412';
const org = process.argv[3] || 'zika';
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page } = await open(dev);
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  const helpBtns = await page.evaluate(() => [...document.querySelectorAll('form button, button')].filter(b => b.querySelector('svg') && !b.textContent.trim() && b.closest('form, [class*="relative"]') && b.getBoundingClientRect().width > 0).map(b => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), cls: b.className.slice(0, 80), inForm: !!b.closest('form'), top: Math.round(r.top + scrollY) }; }));
  log('ICON-ONLY BUTTONS', JSON.stringify(helpBtns.slice(0, 10)));
  const help = page.locator('button.text-gray-400.hover\\:text-primary-600').first();
  if (!(await help.count())) { log('NO HELP BUTTON FOUND'); await browser.close(); return; }
  const hb = await help.evaluate(el => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top + scrollY) }; });
  log('HELP BTN', JSON.stringify(hb));
  await help.evaluate(el => { el.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(200);
  await help.evaluate(el => el.click());
  await page.waitForTimeout(600);
  const st = await dialogState(page);
  log('DOCS', JSON.stringify(st.map(d => ({ t: d.title, panel: d.panel, scroller: d.scrollerScroll, close: d.closeBtn, small: d.smallCount, smallSample: d.small.slice(0, 5), clipped: d.clippedCount }))));
  const cb = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].map(b => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), inPanel: !!b.closest('.rounded-2xl') && b.closest('.rounded-2xl').contains(b) }; }));
  log('DOCS buttons', JSON.stringify(cb));
  log('DOCS doc', JSON.stringify(await docState(page)));
  await page.screenshot({ path: `shots/${dev}-${org}-docs.png` });
  // Can the bottom of the doc be reached by scrolling the overlay?
  await page.mouse.move(200, 500); await page.mouse.wheel(0, 3000); await page.waitForTimeout(400);
  const end = await page.evaluate(() => { const h = [...document.querySelectorAll('h4')].filter(x => x.textContent.includes('No mutation')); if (!h.length) return null; const r = h[0].getBoundingClientRect(); return { top: Math.round(r.top), vh: innerHeight }; });
  log('DOCS bottom heading after wheel', JSON.stringify(end));
  await page.screenshot({ path: `shots/${dev}-${org}-docs-end.png` });
  // close with X
  await page.evaluate(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.querySelector('svg') && x.getBoundingClientRect().width > 0); b && b.click(); });
  await page.waitForTimeout(400);
  log('DOCS closed', (await dialogState(page)).length === 0);
  await browser.close();
})().catch(e => { console.error('ERR', e.message.slice(0, 400)); process.exit(1); });
