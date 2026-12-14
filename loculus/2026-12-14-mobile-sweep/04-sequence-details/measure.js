// Usage: node measure.js <deviceKey> <slug> <url>
// Read-only: taps tabs, dropdowns, info icons, "Show more", "(history)" and dialogs; never clicks Download/Copy/FASTA/TSV links.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const OUT = __dirname;
const DEV = {
  pixel7: devices['Pixel 7'],
  iphone13: devices['iPhone 13'],
  android360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};
const [, , devKey, slug, url] = process.argv;

const snap = (p, label) => p.evaluate((label) => {
  const iw = innerWidth;
  const outside = (el) => el.closest('.fixed') !== null;
  const offenders = [];
  let offCount = 0;
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > iw + 1 && !outside(el)) {
      offCount++;
      if (offenders.length < 6) offenders.push({ tag: el.tagName, cls: String(el.className).slice(0, 70), right: Math.round(r.right), text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50) });
    }
  }
  const clipped = [];
  for (const el of document.querySelectorAll('main *, article *, body *')) {
    if (clipped.length >= 6) break;
    if (el.closest('.fixed, header, nav')) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || el.clientWidth === 0) continue;
    if (!['visible', 'clip'].includes(cs.overflowX)) continue;
    if (el.scrollWidth > el.clientWidth + 1) clipped.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), sw: el.scrollWidth, cw: el.clientWidth, text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) });
  }
  const ta = document.querySelector('[data-testid=fixed-length-text-viewer]');
  let viewer = null;
  if (ta) {
    const scroller = ta.closest('.overflow-auto');
    viewer = { taScrollW: ta.scrollWidth, taClientW: ta.clientWidth, taRectRight: Math.round(ta.getBoundingClientRect().right),
      scrollerSW: scroller && scroller.scrollWidth, scrollerCW: scroller && scroller.clientWidth,
      scrollerH: scroller && Math.round(scroller.getBoundingClientRect().height) };
  }
  const tl = document.querySelector('[role=tablist]');
  let tabs = null;
  if (tl) {
    const tabEls = [...tl.querySelectorAll('[role=tab]')];
    tabs = { rows: new Set(tabEls.map((t) => Math.round(t.getBoundingClientRect().top))).size, tabWidths: tabEls.map((t) => Math.round(t.getBoundingClientRect().width)), tabRight: Math.max(...tabEls.map((t) => Math.round(t.getBoundingClientRect().right))) };
  }
  const dlg = [...document.querySelectorAll('[role=dialog], [aria-modal=true]')].find((e) => e.getBoundingClientRect().width > 0) || null;
  const tbl = [...document.querySelectorAll('table')].find((t) => t.closest('.fixed, [role=dialog], [aria-modal=true]') && t.getBoundingClientRect().width > 0);
  const dialog = tbl ? { tableLeft: Math.round(tbl.getBoundingClientRect().left), tableRight: Math.round(tbl.getBoundingClientRect().right), tableSW: tbl.parentElement.scrollWidth, tableCW: tbl.parentElement.clientWidth, dialogW: dlg ? Math.round(dlg.getBoundingClientRect().width) : null, left: 0, right: 0, scrollH: 0, clientH: 0 } : null;
  const _unused = dlg ? { left: Math.round(dlg.getBoundingClientRect().left), right: Math.round(dlg.getBoundingClientRect().right), w: Math.round(dlg.getBoundingClientRect().width), h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null;
  return { label, iw, docScrollW: document.documentElement.scrollWidth, scale: +visualViewport.scale.toFixed(3), offCount, offenders, clipped, viewer, tabs, dialog };
}, label);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...DEV[devKey] });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 150)));
  const results = { device: devKey, slug, url, steps: [], errors };
  const step = async (label, fn) => {
    try { await fn(); } catch (e) { results.steps.push({ label, error: String(e.message || e).slice(0, 200) }); return; }
  };
  const record = async (label) => { results.steps.push(await snap(p, label)); };
  const shot = async (name) => p.screenshot({ path: path.join(OUT, 'shots', `${devKey}-${slug}-${name}.png`), fullPage: false });

  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  await record('initial');
  await shot('initial');

  // Metadata: tap each data-tooltip / info icon in the page main content
  const tipCount = await p.locator('[data-tooltip-id]').count();
  results.tooltipTriggers = tipCount;
  for (let i = 0; i < Math.min(tipCount, 4); i++) {
    await step(`tooltip#${i}`, async () => {
      const el = p.locator('[data-tooltip-id]').nth(i);
      const txt = ((await el.textContent()) || '').trim().slice(0, 40);
      await el.scrollIntoViewIfNeeded();
      await el.tap({ timeout: 3000 });
      await p.waitForTimeout(500);
      await record(`tooltip#${i} "${txt}"`);
      await p.tap('h1', { timeout: 2000, position: { x: 2, y: 2 } }).catch(() => {});
      await p.waitForTimeout(300);
    });
  }

  // Authors show-more and related
  for (const label of ['Show more']) {
    const loc = p.getByRole('button', { name: label, exact: true });
    const n = await loc.count();
    results.showMoreButtons = n;
    for (let i = 0; i < Math.min(n, 3); i++) {
      await step(`${label}#${i}`, async () => {
        await loc.nth(i).scrollIntoViewIfNeeded();
        const r = await loc.nth(i).boundingBox();
        results.steps.push({ label: `showMore#${i} box`, h: r && Math.round(r.height), w: r && Math.round(r.width) });
        await loc.nth(i).tap({ timeout: 3000 });
        await p.waitForTimeout(400);
        await record(`after Show more #${i}`);
        await p.getByRole('button', { name: 'Show less' }).first().tap({ timeout: 2000 }).catch(() => {});
        await p.waitForTimeout(200);
      });
    }
  }

  // Data use terms history modal "(history)"
  const hist = p.getByRole('button', { name: '(history)' });
  results.historyButtons = await hist.count();
  if (results.historyButtons > 0) {
    await step('history modal', async () => {
      await hist.first().scrollIntoViewIfNeeded();
      await hist.first().tap({ timeout: 3000 });
      await p.waitForTimeout(700);
      await record('data-use-terms history dialog open');
      await shot('dataUseHistory');
      await p.keyboard.press('Escape');
      await p.waitForTimeout(400);
    });
  }

  // Sequence tabs: each tab, then any dropdown inside the box, then viewer
  const tabNames = await p.locator('[role=tab]').allTextContents();
  results.tabs = tabNames;
  for (let i = 0; i < tabNames.length; i++) {
    await step(`tab ${i}`, async () => {
      const tab = p.locator('[role=tab]').nth(i);
      await tab.scrollIntoViewIfNeeded();
      await tab.tap({ timeout: 3000 });
      await p.waitForTimeout(1500);
      await record(`tab "${tabNames[i]}"`);
      await shot(`tab${i}`);
      // open dropdowns in the box below the tabs
      const dd = p.locator('[role=tablist] ~ div select, [role=tablist] ~ div [aria-haspopup]');
      const ddCount = await dd.count();
      for (let j = 0; j < Math.min(ddCount, 2); j++) {
        await step(`tab ${i} dropdown ${j}`, async () => {
          const d = dd.nth(j);
          const tag = await d.evaluate((e) => e.tagName);
          const r = await d.boundingBox();
          results.steps.push({ label: `dropdown ${tag} box`, w: r && Math.round(r.width), h: r && Math.round(r.height), fs: await d.evaluate((e) => getComputedStyle(e).fontSize) });
          if (tag === 'SELECT') {
            // native select: step through each real option so the viewer for every gene/segment is measured
            const vals = await d.evaluate((e) => [...e.options].filter((o) => !o.disabled).map((o) => o.value));
            results.steps.push({ label: `tab ${i} select options`, n: vals.length });
            for (const v of vals.slice(0, 4)) {
              await d.selectOption(v, { timeout: 3000 });
              await p.waitForTimeout(1500);
              await record(`tab "${tabNames[i]}" select=${v}`);
            }
            return;
          }
          await d.tap({ timeout: 3000 });
          await p.waitForTimeout(500);
          await record(`tab "${tabNames[i]}" dropdown ${j} open`);
          await shot(`tab${i}-dd${j}`);
          await p.keyboard.press('Escape');
          await p.waitForTimeout(300);
        });
      }
    });
  }
  // back to first tab for a clean state
  await p.locator('[role=tab]').first().tap().catch(() => {});
  await p.waitForTimeout(800);
  await record('back to first tab');

  // Headless UI link menus (e.g. INSDC accession dropdown arrows): open each, measure the panel
  const menuBtns = p.locator('main button[aria-haspopup=menu], button[aria-haspopup=menu]');
  const nMenus = await menuBtns.count();
  results.menuButtons = nMenus;
  for (let i = 0; i < Math.min(nMenus, 4); i++) {
    await step(`menu#${i}`, async () => {
      const mb = menuBtns.nth(i);
      await mb.scrollIntoViewIfNeeded();
      const rowText = await mb.evaluate((e) => (e.closest('.grid') || e.parentElement).textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
      await mb.tap({ timeout: 3000 });
      await p.waitForTimeout(500);
      const panel = await p.evaluate(() => {
        const m = document.querySelector('[role=menu]');
        if (!m) return null;
        const r = m.getBoundingClientRect();
        return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), iw: innerWidth };
      });
      results.steps.push({ label: `menu#${i} "${rowText}"`, panel, docScrollW: await p.evaluate(() => document.documentElement.scrollWidth) });
      if (panel && panel.right > panel.iw) await shot(`menu${i}-overflow`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
    });
  }

  // Version links and download buttons: measure only, no click
  results.downloadLinks = await p.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /Download (FASTA|metadata)/.test(a.textContent)).map((a) => { const r = a.getBoundingClientRect(); return { text: a.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; }));
  results.versionLinks = await p.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /Previous version|Latest version/.test(a.textContent)).map((a) => { const r = a.getBoundingClientRect(); return { text: a.textContent.trim(), w: Math.round(r.width), right: Math.round(r.right) }; }));
  results.longStrings = await p.evaluate(() => [...document.querySelectorAll('main a, main span, main div, main td')].filter((e) => e.children.length === 0 && e.textContent.trim().length > 30).map((e) => { const r = e.getBoundingClientRect(); return { len: e.textContent.trim().length, right: Math.round(r.right), text: e.textContent.trim().slice(0, 50) }; }).filter((x) => x.right > innerWidth - 2).slice(0, 8));
  results.smallButtons = await p.evaluate(() => [...document.querySelectorAll('main button, main a')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).map((b) => { const r = b.getBoundingClientRect(); return `${(b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 30) || '[icon]'} ${Math.round(r.width)}x${Math.round(r.height)}`; }).slice(0, 25));
  await record('final');
  results.pageErrors = errors;
  fs.writeFileSync(path.join(OUT, 'results', `${devKey}-${slug}.json`), JSON.stringify(results, null, 1));
  console.log('done', devKey, slug, 'steps', results.steps.length);
  await b.close();
})().catch((e) => { console.error('FATAL', devKey, slug, e); process.exit(1); });
