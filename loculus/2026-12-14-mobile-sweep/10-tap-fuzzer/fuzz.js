// Interaction fuzzer for mobile overflow / zoom-out / clipped-popup bugs.
// For each safe interactive element on a page: fresh load -> (optional pre-step) -> tap -> measure
// -> popup inspection -> follow-up gestures (vertical swipe, horizontal scroller set/swipe) -> close attempt.
//
// Usage:
//   node fuzz.js --device 390 --page zika-search            (one page key)
//   node fuzz.js --device 360 --page all                    (all keys in CONFIG.pages)
//   node fuzz.js --device 390 --page zika-search --max 5    (first 5 candidates, smoke test)
//   Output: results/<device>/<key>.json and a summary on stdout.
// Read-only: never follows links (navigation is detected, reverted, and the element blacklisted).

const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

// ============================ CONFIG ============================
const CONFIG = {
  base: process.env.BASE_URL || 'https://pathoplexus.org',
  devices: {
    '360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
    '390': { ...devices['iPhone 13'] },   // Chromium approximation of iPhone 13
    '412': { ...devices['Pixel 7'] },
  },
  pages: {
    'landing':            { path: '/' },
    'zika-search':        { path: '/zika/search' },
    'zika-search-open':   { path: '/zika/search', pre: 'openSearch' },
    'mpox-search':        { path: '/mpox/search' },
    'mpox-search-open':   { path: '/mpox/search', pre: 'openSearch' },
    'cchf-search':        { path: '/cchf/search' },
    'cchf-search-open':   { path: '/cchf/search', pre: 'openSearch' },
    'seq-zika-linkmenu':  { path: '/seq/PP_0081VV4.3' },
    'seq-zika-plain':     { path: '/seq/PP_0080F27.1' },
    'seq-mpox-linkmenu':  { path: '/seq/PP_000PTZV.3' },
    'seq-cchf-linkmenu':  { path: '/seq/PP_000SPJP.1' },   // verify it is cchf; see report
    'group-2080':         { path: '/group/2080' },
    'docs-tables':        { path: '/docs/how-to/upload-raw-reads' },
    'docs-metadataformat':{ path: '/docs/concepts/metadataformat' },
  },
  // Candidate selector (enumerated once per fresh page state, tagged data-fuzz-idx).
  candidateSelector: [
    'button', '[role=button]', 'summary', '[aria-haspopup]', '[aria-expanded]', '[data-tooltip-id]',
    '[role=tab]', '[role=switch]', '[role=checkbox]', '[role=combobox]', 'label', 'input[type=checkbox]',
    'input[type=radio]', '[onclick]', '[style*="cursor: pointer"]', '[class*="cursor-pointer"]', 'a:not([href])',
    'a[href="#"]', 'svg[aria-label]', 'span[title]',
  ].join(','),
  // Text / attribute patterns that mean "do not tap" (unless the element is a menu/popup toggle).
  blacklistText: /download|submit|log ?in|log ?out|sign ?(in|up|out)|delete|remove|save|register|copy|share|approve|reject|cancel|discard|send|upload|create|publish|revise|revoke|release|confirm|logout|edit|reset|clear|add|invite|generate/i,
  // Elements that open a popup do not themselves download; these are tappable even if the text matches.
  popupAttrs: ['aria-haspopup', 'aria-expanded'],
  // Popup-ish selector used to find new overlays after a tap.
  popupSelector: '[role=menu],[role=dialog],[role=listbox],[role=tooltip],[role=alert],.react-tooltip,[id$="-tip"],[class*="tooltip"],[class*="popover"],[class*="menu"],[class*="dropdown"],[data-headlessui-state]',
  perGroup: 2,            // candidates sharing a signature (tag+classes+role+label) -> test at most this many
  waitAfterTapMs: 300,
  waitAfterGestureMs: 250,
  outDir: path.join(__dirname, 'results'),
};
// ================================================================

function parseArgs(argv) {
  const a = { device: '390', page: 'all', max: Infinity };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--device') a.device = argv[++i];
    else if (argv[i] === '--page') a.page = argv[++i];
    else if (argv[i] === '--max') a.max = Number(argv[++i]);
    else if (argv[i] === '--tip-only') a.tipOnly = true;
  }
  return a;
}

// Runs in page. Measures document + visual viewport state and visible popups.
const MEASURE = (popupSel) => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    return getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  };
  const rect = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  // Walk ancestors; report the first one that clips the element (overflow != visible) and does not contain it.
  const clipper = (el) => {
    const r = el.getBoundingClientRect();
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const ar = a.getBoundingClientRect();
        if (r.left < ar.left - 0.5 || r.right > ar.right + 0.5 || r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5) {
          return `${a.tagName.toLowerCase()}.${[...a.classList].slice(0, 3).join('.')} (${cs.overflowX}/${cs.overflowY})`;
        }
      }
    }
    return null;
  };
  const describe = (el) => {
    const cs = getComputedStyle(el);
    const r = rect(el);
    const fullyInViewport = el.getBoundingClientRect().left >= -0.5 && el.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5 &&
      el.getBoundingClientRect().top >= -0.5 && el.getBoundingClientRect().bottom <= innerHeight + 0.5;
    const clip = clipper(el);
    return {
      tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '', id: el.id || '',
      cls: [...el.classList].slice(0, 6).join('.'), text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      position: cs.position, rect: r, fullyInViewport, clippedBy: clip,
      parentChain: (() => { const out = []; let a = el.parentElement; for (let i = 0; i < 3 && a; i++, a = a.parentElement) out.push(a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') + '.' + [...a.classList].slice(0, 2).join('.')); return out; })(),
    };
  };
  const base = window.__fzBase || new Set();
  const popups = () => [...document.querySelectorAll(popupSel)].filter(vis).filter(el => !base.has(el)).filter(el => {
    // Ignore huge page containers that merely match a class substring.
    const r = el.getBoundingClientRect();
    return r.width < document.documentElement.clientWidth * 1.5 && r.height < innerHeight * 3 && !el.matches('body,html,main,header,footer,nav,section');
  });
  const offenders = [...document.querySelectorAll('body *')].filter(el => {
    if (!vis(el)) return false;
    const r = el.getBoundingClientRect();
    return r.right > document.documentElement.clientWidth + 0.5 && r.left < document.documentElement.clientWidth;
  });
  const st = {
    clientW: document.documentElement.clientWidth, innerW: window.innerWidth, innerHeight, docScrollW: document.documentElement.scrollWidth,
    scale: Math.round(visualViewport.scale * 1000) / 1000, scrollY: Math.round(scrollY),
    bodyOverflowX: getComputedStyle(document.body).overflowX, htmlOverflowX: getComputedStyle(document.documentElement).overflowX,
  };
  st.popups = popups().map(describe);
  // Elements past the right edge that are NOT inside a horizontal scroller (these widen the page).
  st.widening = offenders.filter(el => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return false;
    }
    return true;
  }).slice(0, 6).map(describe);
  st.offscreenPopupCount = st.popups.filter(p => !p.fullyInViewport).length;
  return st;
};

// Enumerate candidates on the current page; tag them with data-fuzz-idx.
const ENUMERATE = ({ sel, blackSrc, popupAttrs }) => {
  const blackRe = new RegExp(blackSrc, 'i');
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none' && !el.closest('[aria-hidden=true]'); };
  let idx = 0; const out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll(sel)) {
    if (!vis(el) || el.disabled) continue;
    if (seen.has(el)) continue; seen.add(el);
    const link = el.closest('a[href]');
    const realHref = el.tagName === 'A' ? el.getAttribute('href') : (link ? link.getAttribute('href') : null);
    const label = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.getAttribute('data-tooltip-id') || '').replace(/\s+/g, ' ').trim();
    const isPopupToggle = popupAttrs.some(a => el.hasAttribute(a));
    const inForm = !!el.closest('form');
    const submitLike = el.tagName === 'BUTTON' && (el.type === 'submit' || (inForm && el.type !== 'button'));
    let skip = null;
    if (realHref && realHref !== '#' && !realHref.startsWith('javascript:')) skip = 'navigates:' + realHref.slice(0, 60);
    else if (el.tagName === 'A' && el.target === '_blank') skip = 'new-tab';
    else if (submitLike) skip = 'submit';
    else if (blackRe.test(label) && !isPopupToggle) skip = 'blacklisted-text';
    const id = String(idx++);
    el.setAttribute('data-fuzz-idx', id);
    const r = el.getBoundingClientRect();
    out.push({ idx: id, tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '', cls: [...el.classList].slice(0, 3).join('.'), label: label.slice(0, 70),
      popupToggle: isPopupToggle, href: realHref, skip, rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
      tipTrunc: el.hasAttribute('data-tooltip-id'), ancestorsWithCursor: null });
  }
  return out;
};

async function loadPage(page, url, pre) {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(400);
  if (pre === 'openSearch') {
    const b = page.getByRole('button', { name: /Modify search query/ }).first();
    if (await b.count()) { await b.tap(); await page.waitForTimeout(600); }
  }
}

// Count visible popups that were not in the baseline (same rule as MEASURE).
const OPEN_COUNT = (popupSel) => {
  const base = window.__fzBase || new Set();
  return [...document.querySelectorAll(popupSel)].filter(el => {
    if (base.has(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
  }).length;
};

async function tryClickClose(page, popupSel) {
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  if ((await page.evaluate(OPEN_COUNT, popupSel)) === 0) return 'escape';
  const pt = await page.evaluate(() => {
    for (let y = innerHeight - 20; y > 60; y -= 20) for (let x = 6; x < document.documentElement.clientWidth; x += 40) {
      const el = document.elementFromPoint(x, y);
      if (!el || el.closest('a,button,[role=button],label,input,select,textarea,[role=menu],[role=dialog],[role=listbox]')) continue;
      if (['BODY', 'MAIN', 'DIV', 'SECTION', 'P', 'SPAN', 'H1', 'H2', 'H3', 'TD'].includes(el.tagName)) return { x, y };
    }
    return null;
  });
  if (pt) { await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(250);
    if ((await page.evaluate(OPEN_COUNT, popupSel)) === 0) return 'outside-tap'; }
  return 'NOT-CLOSED';
}


// Scroller probe: for every horizontal scroller that holds tooltip triggers,
// scroll it right -> tap a visible trigger -> check the tooltip is visible -> scroll back to 0 -> measure.
async function tipScrollProbe(page, ctx, url, pre) {
  const out = [];
  await loadPage(page, url, pre);
  // the results table renders client-side; wait for a tooltip trigger before reading the DOM
  await page.waitForSelector('[data-tooltip-id]', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  const plan = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none'; };
    const scs = [...document.querySelectorAll('body *')].filter(el => {
      const cs = getComputedStyle(el); return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2;
    });
    return scs.map((s, si) => {
      s.setAttribute('data-fuzz-scroller', String(si));
      const trig = [...s.querySelectorAll('[data-tooltip-id]')].filter(vis);
      trig.forEach((e, ti) => e.setAttribute('data-fuzz-tip', si + '-' + ti));
      return { si, sw: s.scrollWidth, cw: s.clientWidth, triggers: trig.length, tooltipIds: [...new Set(trig.map(e => e.getAttribute('data-tooltip-id')))] };
    });
  });
  for (const sc of plan.filter(p => p.triggers > 0)) {
    // Pick triggers that are inside the scroller's visible area at some scroll position, spread across
    // the scroller (the first, middle and last found). Each pick remembers the scrollLeft that shows it.
    const picks = await page.evaluate((si) => {
      const s = document.querySelector(`[data-fuzz-scroller="${si}"]`); const found = [];
      const max = s.scrollWidth - s.clientWidth; const seen = new Set();
      for (let x = 0; x <= max + 1; x += Math.max(60, Math.floor(s.clientWidth / 2))) {
        s.scrollLeft = Math.min(x, max); const sr = s.getBoundingClientRect();
        for (const e of s.querySelectorAll('[data-fuzz-tip]')) {
          const r = e.getBoundingClientRect(); const id = e.getAttribute('data-fuzz-tip');
          if (!seen.has(id) && r.width > 0 && r.left >= sr.left && r.right <= sr.right) { seen.add(id); found.push({ tip: id, scrollTo: Math.min(x, max) }); }
        }
      }
      s.scrollLeft = 0;
      const n = found.length; if (n <= 3) return found;
      return [found[0], found[Math.floor(n / 2)], found[n - 1]];
    }, sc.si);
    for (const pick of picks) {
      const tip = pick.tip;
      const row = { kind: 'tip-scroll', scroller: sc.si, scrollerSW: sc.sw, scrollerCW: sc.cw, tip, tooltipIds: sc.tooltipIds };
      try {
        await loadPage(page, url, pre);
        await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) { } });
        // retag this scroller and its triggers after the reload
        await page.evaluate((si) => {
          const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
          const scs = [...document.querySelectorAll('body *')].filter(el => { const cs = getComputedStyle(el); return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2; });
          scs.forEach((s, i) => { s.setAttribute('data-fuzz-scroller', String(i)); [...s.querySelectorAll('[data-tooltip-id]')].filter(vis).forEach((e, ti) => e.setAttribute('data-fuzz-tip', i + '-' + ti)); });
        }, sc.si);
        row.before = await page.evaluate(MEASURE, CONFIG.popupSelector);
        await page.evaluate(([si, x]) => { const s = document.querySelector(`[data-fuzz-scroller="${si}"]`); s.scrollLeft = x; }, [sc.si, pick.scrollTo]);
        await page.waitForTimeout(150);
        const tips = [];
        const onPopup = async (p) => { tips.push(p.url()); await p.close().catch(() => {}); };
        page.on('popup', onPopup);
        await page.evaluate((s) => { window.__fzBase = new Set([...document.querySelectorAll(s)].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })); }, CONFIG.popupSelector);
        const loc = page.locator(`[data-fuzz-tip="${tip}"]`).first();
        row.tipLabel = (await loc.innerText().catch(() => '')).slice(0, 40);
        try { await loc.tap({ timeout: 4000 }); row.tapOk = true; } catch (e) { row.tapOk = false; row.tapErr = e.message.split('\n')[0].slice(0, 140); }
        await page.waitForTimeout(400);
        page.off('popup', onPopup);
        row.newTabs = tips.length;
        // the tooltip: the element named by data-tooltip-id, or any react-tooltip shown
        row.tooltipVisible = await page.evaluate((ids) => ids.some(id => {
          const el = document.getElementById(id); if (!el) return false; const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).opacity !== '0';
        }), sc.tooltipIds);
        row.afterTap = await page.evaluate(MEASURE, CONFIG.popupSelector);
        await page.evaluate((si) => { const s = document.querySelector(`[data-fuzz-scroller="${si}"]`); s.scrollLeft = 0; }, sc.si);
        await page.waitForTimeout(300);
        row.afterScrollLeft0 = await page.evaluate(MEASURE, CONFIG.popupSelector);
        row.flags = [];
        for (const [n, m] of [['afterTap', row.afterTap], ['afterScrollLeft0', row.afterScrollLeft0]]) {
          if (m.docScrollW > m.clientW + 1 || m.scale < 0.99) row.flags.push(`ZOOM@${n}(docW ${m.docScrollW} vs clientW ${m.clientW}, scale ${m.scale})`);
          for (const p of m.popups) if (!p.fullyInViewport) row.flags.push(`POPUP-OFFSCREEN@${n} ${p.tag}[${p.role}] ${p.rect.l}..${p.rect.r}`);
        }
        row.result = !row.tapOk ? 'UNTAPPED' : (row.flags.length ? 'FLAG' : (row.tooltipVisible ? 'ok' : 'ok-no-tooltip'));
      } catch (e) { row.result = 'error'; row.err = e.message.split('\n')[0].slice(0, 200); }
      out.push(row);
      console.error(`  tip-scroll s${sc.si} ${tip} "${row.tipLabel}" -> ${row.result} tooltip=${row.tooltipVisible} ${(row.flags || []).slice(0, 2).join(' | ')}`);
    }
  }
  return out;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const keys = args.page === 'all' ? Object.keys(CONFIG.pages) : args.page.split(',');
  const dir = path.join(CONFIG.outDir, args.device);
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const summary = [];
  for (const key of keys) {
    const entry = CONFIG.pages[key];
    const url = CONFIG.base + entry.path;
    const ctx = await browser.newContext({ ...CONFIG.devices[args.device] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const rows = [];
    let cands;
    if (args.tipOnly) {
      const page2 = page;
      const tipRows = await tipScrollProbe(page2, ctx, url, entry.pre);
      fs.writeFileSync(path.join(dir, key + '.tipprobe.json'), JSON.stringify({ url, device: args.device, rows: tipRows }, null, 1));
      console.log(key, 'tip-scroll rows', tipRows.length, tipRows.map(r => r.result).join(','));
      await ctx.close();
      continue;
    }
    try {
      await loadPage(page, url, entry.pre);
      cands = await page.evaluate(ENUMERATE, { sel: CONFIG.candidateSelector, blackSrc: CONFIG.blacklistText.source, popupAttrs: CONFIG.popupAttrs });
    } catch (e) { rows.push({ fatal: 'enumerate: ' + e.message }); cands = []; console.error('enumerate failed', key, e.message); }
    const baseline = await page.evaluate(() => null);
    // Sample: candidates with the same signature behave the same; test at most perGroup of each.
    const sigOf = (c) => [c.tag, c.cls, c.role, c.popupToggle ? 'PT' : '', (c.tag === 'button' || c.tag === 'summary' || c.tag === 'label' || c.popupToggle) ? c.label : '', c.tipTrunc ? 'TIP' : ''].join('|');
    const seenSig = {};
    for (const c of cands) {
      if (c.skip) continue;
      const k = sigOf(c); seenSig[k] = (seenSig[k] || 0) + 1;
      if (seenSig[k] > CONFIG.perGroup) c.skip = 'sampled-out (same signature)';
    }
    const testable = cands.slice(0, args.max);
    console.error(`[${args.device}] ${key}: ${cands.length} candidates, ${cands.filter(c => !c.skip).length} tappable`);
    for (const c of testable) {
      const row = { key, device: args.device, ...c };
      if (c.skip) { row.result = 'skipped'; rows.push(row); continue; }
      try {
        // fresh state: a reload drops the data-fuzz-idx tags, so re-tag with the same deterministic order
        await loadPage(page, url, entry.pre);
        await page.evaluate(ENUMERATE, { sel: CONFIG.candidateSelector, blackSrc: CONFIG.blacklistText.source, popupAttrs: CONFIG.popupAttrs });
        const loc = page.locator(`[data-fuzz-idx="${c.idx}"]`).first();
        const navs = [], tabs = [];
        const onNav = (f) => { if (f === page.mainFrame() && new URL(f.url()).pathname !== new URL(url).pathname) navs.push(f.url()); };
        const onPopup = async (p) => { tabs.push(p.url()); await p.close().catch(() => {}); };
        page.on('framenavigated', onNav); page.on('popup', onPopup);
        await page.evaluate((s) => { const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; };
          window.__fzBase = new Set([...document.querySelectorAll(s)].filter(vis)); }, CONFIG.popupSelector);
        row.before = await page.evaluate(MEASURE, CONFIG.popupSelector);
        // scroll into view (no tap yet); then tap
        await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        try { await loc.tap({ timeout: 4000 }); row.tapOk = true; }
        catch (e) { row.tapOk = false; row.tapErr = e.message.split('\n')[0].slice(0, 160); }
        await page.waitForTimeout(CONFIG.waitAfterTapMs);
        page.off('framenavigated', onNav); page.off('popup', onPopup);
        if (!row.tapOk) {
          // Not tapped: record what covers the element's centre, and do not count it as a pass.
          row.coveredBy = await page.evaluate((idx) => {
            const el = document.querySelector(`[data-fuzz-idx="${idx}"]`); if (!el) return 'not-in-dom';
            const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return t ? (t === el ? 'self' : t.tagName.toLowerCase() + '.' + [...t.classList].slice(0, 3).join('.') + ' "' + (t.innerText || '').slice(0, 30) + '"') : 'offscreen';
          }, c.idx);
          row.result = 'UNTAPPED'; rows.push(row); console.error(`  ${row.idx} ${row.tag} "${row.label}" -> UNTAPPED (covered by ${row.coveredBy})`); continue;
        }
        if (navs.length) { row.result = 'NAVIGATED'; row.navTo = navs[navs.length - 1]; rows.push(row); continue; }
        if (tabs.length) { row.result = 'NEW-TAB'; row.newTab = tabs[0]; rows.push(row); console.error(`  ${row.idx} ${row.tag} "${row.label}" -> NEW-TAB`); continue; }
        row.afterTap = await page.evaluate(MEASURE, CONFIG.popupSelector);
        // new popups only, for the report
        row.newPopups = row.afterTap.popups.filter(p => true).slice(0, 5);
        // follow-up 1: vertical swipe
        const cx = Math.round((await page.evaluate(() => document.documentElement.clientWidth)) / 2);
        const cy = Math.round((await page.evaluate(() => innerHeight)) * 0.6);
        const cdp = await ctx.newCDPSession(page);
        const swipe = (xd, yd) => cdp.send('Input.synthesizeScrollGesture', { x: cx, y: cy, xDistance: xd, yDistance: yd, gestureSourceType: 'touch', speed: 900 }).catch(() => {});
        await swipe(0, -350); await page.waitForTimeout(CONFIG.waitAfterGestureMs);
        row.afterVSwipe = await page.evaluate(MEASURE, CONFIG.popupSelector);
        // follow-up 2: horizontal scrollers. set scrollLeft to 0 and max, and swipe both ways over the first 3 scrollers
        row.hScrollers = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => {
          const cs = getComputedStyle(el); if (!(cs.overflowX === 'auto' || cs.overflowX === 'scroll' || cs.overflowX === 'hidden')) return false;
          return el.scrollWidth > el.clientWidth + 2 && el.getBoundingClientRect().width > 0;
        }).slice(0, 3).map((el, i) => { el.setAttribute('data-fuzz-hs', String(i)); return { i, cls: [...el.classList].slice(0, 3).join('.'), sw: el.scrollWidth, cw: el.clientWidth }; }));
        row.hSteps = [];
        for (const s of row.hScrollers) {
          const sl = page.locator(`[data-fuzz-hs="${s.i}"]`);
          const box = await sl.boundingBox().catch(() => null);
          for (const step of ['left0', 'leftMax', 'swipeLeft', 'swipeRight']) {
            if (step === 'left0') await sl.evaluate(el => { el.scrollLeft = 0; });
            if (step === 'leftMax') await sl.evaluate(el => { el.scrollLeft = el.scrollWidth; });
            if (step === 'swipeLeft' && box) { await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + Math.min(box.height / 2, 60)), xDistance: -180, yDistance: 0, gestureSourceType: 'touch', speed: 700 }).catch(() => {}); }
            if (step === 'swipeRight' && box) { await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + Math.min(box.height / 2, 60)), xDistance: 180, yDistance: 0, gestureSourceType: 'touch', speed: 700 }).catch(() => {}); }
            await page.waitForTimeout(CONFIG.waitAfterGestureMs);
            row.hSteps.push({ scroller: s.i, step, m: await page.evaluate(MEASURE, CONFIG.popupSelector) });
          }
        }
        // follow-up 3: close attempt
        row.closedBy = await tryClickClose(page, CONFIG.popupSelector);
        row.afterClose = await page.evaluate(MEASURE, CONFIG.popupSelector);
        // flags
        const all = [['beforeTap', row.before], ['afterTap', row.afterTap], ['afterVSwipe', row.afterVSwipe], ...row.hSteps.map(h => [`h:${h.scroller}:${h.step}`, h.m])];
        row.flags = [];
        const zoomed = all.filter(([, m]) => m.docScrollW > m.clientW + 1 || m.scale < 0.99);
        if (zoomed.length) row.flags.push('ZOOM@' + zoomed.map(([n, m]) => `${n}(docW ${m.docScrollW} vs clientW ${m.clientW}, scale ${m.scale})`).slice(0, 3).join(' '));
        const cut = all.flatMap(([n, m]) => m.popups.filter(p => !p.fullyInViewport).map(p => `${n}:${p.tag}${p.role ? '[' + p.role + ']' : ''} ${p.rect.l}..${p.rect.r}`));
        if (cut.length) row.flags.push('POPUP-OFFSCREEN ' + cut.slice(0, 2).join('; '));
        if (row.closedBy === 'NOT-CLOSED') row.flags.push('NOT-CLOSED');
        row.result = row.flags.length ? 'FLAG' : (row.afterTap.popups.length ? 'ok-popup' : 'ok');
        // A horizontal scroller that widens the page after its own swipe is a finding in its own right.
      } catch (e) { row.result = 'error'; row.err = e.message.split('\n')[0].slice(0, 200); }
      rows.push(row);
      const f = rows[rows.length - 1];
      if (f.result !== 'skipped') console.error(`  ${f.idx} ${f.tag} "${f.label}" -> ${f.result} ${f.flags ? f.flags.join(' | ') : ''}`);
    }
    fs.writeFileSync(path.join(dir, key + '.json'), JSON.stringify({ url, device: args.device, rows }, null, 1));
    const flagged = rows.filter(r => ['FLAG', 'NAVIGATED', 'error', 'NEW-TAB', 'UNTAPPED'].includes(r.result));
    summary.push({ key, candidates: cands.length, tested: rows.filter(r => r.result && r.result !== 'skipped').length, flagged: flagged.length, flags: flagged.filter(r => r.result === 'FLAG').map(r => r.idx + ' ' + r.label + ' ' + r.flags.join(' ')) });
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(summary, null, 1));
}

run().catch(e => { console.error('FATAL', e); process.exit(1); });
