// Full pass over "Download all entries": tick data-use-terms (no download is triggered), read each data-type href,
// open the field selector, close it. Never clicks the Download anchor.
const { open, docState, dialogState } = require('./lib.js');
const dev = process.argv[2] || 'pixel412';
const org = process.argv[3] || 'zika';
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page } = await open(dev);
  await page.goto(`https://pathoplexus.org/${org}/search`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /^Download (all entries|\d)/ }).first().evaluate(el => el.click());
  await page.waitForTimeout(500);
  const bg = await page.evaluate(() => window.scrollY);
  await page.mouse.move(200, 400); await page.mouse.wheel(0, 600); await page.waitForTimeout(400);
  log('BG-SCROLL scrollY before-wheel', bg, 'after-wheel', await page.evaluate(() => window.scrollY));
  // Tick the data-use-terms checkbox (does not trigger a download)
  const terms = page.locator('input[name="data-use-terms-agreement"]');
  if (await terms.count()) { await terms.evaluate(el => el.click()); await page.waitForTimeout(200); }
  const href = async (tag) => {
    const info = await page.locator('[data-testid="start-download"]').evaluate((a) => ({
      len: a.getAttribute('href').length, disabled: a.getAttribute('aria-disabled'), head: a.getAttribute('href').slice(0, 160) }));
    const copy = await page.locator('[data-testid="copy-download-url"]').count();
    log(tag, JSON.stringify(info), 'copyBtn', copy);
    return info;
  };
  await href('after-terms');
  const n = await page.locator('input[name="dataType"]').count();
  for (let i = 0; i < n; i++) {
    await page.locator('input[name="dataType"]').nth(i).evaluate(el => el.click());
    await page.waitForTimeout(250);
    await href(`dataType#${i}`);
    const st = await dialogState(page);
    log(`STATE dataType#${i}`, JSON.stringify(st.map(d => ({ t: d.title, panel: d.panel, scroller: d.scrollerScroll, close: d.closeBtn, small: d.smallCount, clipped: d.clippedCount, smallFont: d.smallFont }))));
    await page.screenshot({ path: `shots/${dev}-${org}-dl-type${i}.png` });
  }
  // back to metadata for the field selector
  await page.locator('input[name="dataType"]').nth(0).evaluate(el => el.click());
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /Choose fields/ }).first().evaluate(el => el.click());
  await page.waitForTimeout(500);
  const fs = (await dialogState(page)).find(d => d.title.startsWith('Select fields'));
  log('FIELDS MODAL', JSON.stringify(fs && { panel: fs.panel, scroller: fs.scrollerScroll, close: fs.closeBtn, small: fs.smallCount, clipped: fs.clippedCount, smallFont: fs.smallFont, smallSample: fs.small.slice(0, 6) }));
  log('FIELDS doc', JSON.stringify(await docState(page)));
  await page.screenshot({ path: `shots/${dev}-${org}-fields.png` });
  // scroll inside the field modal's list and check it moved
  const sc = await page.evaluate(() => { const l = [...document.querySelectorAll('.overflow-y-auto')].find(e => e.className.includes('max-h-[60vh]')); if (!l) return null; l.scrollTop = 300; return { ch: l.clientHeight, sh: l.scrollHeight, st: l.scrollTop }; });
  log('FIELDS list scroll', JSON.stringify(sc));
  await page.screenshot({ path: `shots/${dev}-${org}-fields-scrolled.png` });
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Close'); b[b.length - 1].click(); });
  await page.waitForTimeout(400);
  log('after fields close, fields dialog open:', !!(await dialogState(page)).find(d => d.title.startsWith('Select fields')));
  await browser.close();
})().catch(e => { console.error('ERR', e.message.slice(0, 400)); process.exit(1); });
