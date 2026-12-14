// Reusable page-independent mobile checks (seed for a Loculus Playwright mobile test).
//  (a) iOS focus-zoom risk: visible input/select/textarea/contenteditable with computed font-size < 16px
//  (b) tap targets: visible a/button/[role=button]/checkbox/radio/summary smaller than 24x24 (AA min)
//      and 44x44; pairs that overlap or sit < 8px apart (nested pairs excluded)
//  Also records the viewport meta content and document overflow.
//
// Usage:
//   node mobile-ui-checks.js --device pixel7 --out results.json [--open-search] URL [URL...]
//   devices: pixel7 (412px), iphone13 (390px, Chromium approximation), android360 (360x740)
//   --open-search clicks "Modify search query" when present (mobile search form).
//   Output: JSON per page on stdout summary + full JSON to --out.
const { chromium, devices } = require('playwright');
const fs = require('fs');

const DEVICE_PROFILES = {
  pixel7: devices['Pixel 7'],
  iphone13: devices['iPhone 13'],
  android360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
};

// Runs inside the page. Returns plain data only.
function inPageAudit() {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true, opacityProperty: false });
    return getComputedStyle(el).display !== 'none';
  };
  const label = (el) => {
    const id = el.id;
    let t = el.getAttribute('aria-label') || '';
    if (!t && id) { const l = document.querySelector(`label[for="${CSS.escape(id)}"]`); if (l) t = l.innerText; }
    if (!t) { const l = el.closest('label'); if (l) t = l.innerText; }
    if (!t) t = el.getAttribute('placeholder') || el.innerText || el.value || el.getAttribute('title') || '';
    return t.replace(/\s+/g, ' ').trim().slice(0, 80);
  };
  const sel = (el) => {
    const cls = [...el.classList].slice(0, 6).join('.');
    return el.tagName.toLowerCase() + (el.id && !/:r/.test(el.id) ? '#' + el.id : '') + (cls ? '.' + cls : '');
  };
  // component hint: nearest ancestor with an id, data-testid, role or aria-label
  const hint = (el) => {
    let a = el.parentElement;
    while (a && a !== document.body) {
      const id = a.id && !/:r/.test(a.id) ? '#' + a.id : '';
      const tid = a.getAttribute('data-testid') || a.getAttribute('data-component') || '';
      const role = a.getAttribute('role') || '';
      const al = a.getAttribute('aria-label') || '';
      if (id || tid || role || al) return (a.tagName.toLowerCase() + id + (tid ? `[${tid}]` : '') + (role ? `[role=${role}]` : '') + (al ? `[aria-label="${al.slice(0,40)}"]` : '')).slice(0, 120);
      a = a.parentElement;
    }
    return 'body>' + (el.parentElement ? el.parentElement.tagName.toLowerCase() + '.' + [...(el.parentElement.classList)].slice(0, 3).join('.') : '');
  };
  const twClasses = (el) => [...el.classList].filter(c => /(^|:)(text-|font-|h-|w-|p[xy]?-|px-|py-)/.test(c)).join(' ');

  // (a) font-size
  const fieldSel = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=reset]):not([type=range]):not([type=color]):not([type=file]), select, textarea, [contenteditable=""], [contenteditable="true"]';
  const fields = [...document.querySelectorAll(fieldSel)].filter(vis).map(el => {
    const r = el.getBoundingClientRect();
    return { selector: sel(el), type: el.type || el.tagName.toLowerCase(), label: label(el), fontSize: parseFloat(getComputedStyle(el).fontSize),
      classes: twClasses(el), hint: hint(el), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  });

  // (b) tap targets
  const tSel = 'a[href], button, [role=button], input[type=checkbox], input[type=radio], summary';
  const targets = [...document.querySelectorAll(tSel)].filter(el => vis(el) && !el.disabled && el.getAttribute('aria-hidden') !== 'true' && !el.closest('[aria-hidden=true]'));
  const items = targets.map((el, i) => {
    const r = el.getBoundingClientRect();
    const display = getComputedStyle(el).display;
    // checkboxes/radios are often visually tiny inside a larger <label>: the label is the real tap area
    let lab = null;
    if (el.matches('input[type=checkbox], input[type=radio]')) {
      const l = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
      if (l && vis(l)) lab = l.getBoundingClientRect();
    }
    const eff = lab && lab.width * lab.height > r.width * r.height ? lab : r;
    return { i, tag: el.tagName.toLowerCase(), selector: sel(el), text: (el.getAttribute('aria-label') || el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      href: el.tagName === 'A' ? (el.getAttribute('href') || '').slice(0, 80) : '', inline: display === 'inline',
      hint: hint(el), w: Math.round(eff.width * 10) / 10, h: Math.round(eff.height * 10) / 10, usedLabel: eff === lab,
      x: Math.round(eff.left), y: Math.round(eff.top), r: eff.right, b: eff.bottom, el };
  });
  // pair checks among non-inline targets (inline text links are excluded from size and spacing)
  const pairs = [];
  const block = items.filter(t => !t.inline);
  const elIdx = new Map(block.map(t => [t.el, t]));
  for (let a = 0; a < block.length; a++) {
    const A = block[a];
    for (let b = a + 1; b < block.length; b++) {
      const B = block[b];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue; // nested (e.g. icon button inside link)
      const gx = Math.max(0, Math.max(A.x, B.x) - Math.min(A.r, B.r));
      const gy = Math.max(0, Math.max(A.y, B.y) - Math.min(A.b, B.b));
      const ox = Math.min(A.r, B.r) - Math.max(A.x, B.x);
      const oy = Math.min(A.b, B.b) - Math.max(A.y, B.y);
      if (ox <= 0 && oy <= 0 && (gx > 0 || gy > 0)) {
        // separated on both axes: distance is the diagonal
        const d = Math.hypot(gx, gy);
        if (d < 8) pairs.push({ kind: 'near', d: Math.round(d * 10) / 10, a: A.i, b: B.i });
      } else if (ox > 0 && oy > 0) {
        pairs.push({ kind: 'overlap', d: 0, a: A.i, b: B.i });
      } else {
        const d = Math.hypot(Math.max(gx, 0), Math.max(gy, 0));
        if (d < 8 && d >= 0) pairs.push({ kind: 'near', d: Math.round(d * 10) / 10, a: A.i, b: B.i });
      }
    }
  }
  const strip = ({ el, r, b, ...rest }) => rest;
  const docW = document.documentElement.scrollWidth;
  return {
    url: location.pathname,
    innerWidth: innerWidth,
    docScrollWidth: docW,
    scale: visualViewport.scale,
    viewportMeta: (document.querySelector('meta[name=viewport]') || {}).content || null,
    fields,
    targets: items.map(strip),
    pairs: pairs.map(p => ({ ...p, a: items[p.a] ? { selector: items[p.a].selector, text: items[p.a].text, hint: items[p.a].hint, w: items[p.a].w, h: items[p.a].h, inline: items[p.a].inline } : p.a, b: items[p.b] ? { selector: items[p.b].selector, text: items[p.b].text, hint: items[p.b].hint, w: items[p.b].w, h: items[p.b].h, inline: items[p.b].inline } : p.b })),
    inlineLinks: items.filter(t => t.inline).length,
  };
}

async function openSearchIfPresent(page) {
  const btn = page.getByRole('button', { name: /Modify search query/ }).first();
  if (await btn.count() && await btn.isVisible()) {
    await btn.tap();
    await page.waitForTimeout(600);
    return true;
  }
  return false;
}

async function main() {
  const argv = process.argv.slice(2);
  let device = 'pixel7', out = null, openSearch = false; const urls = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--device') device = argv[++i];
    else if (argv[i] === '--out') out = argv[++i];
    else if (argv[i] === '--open-search') openSearch = true;
    else urls.push(argv[i]);
  }
  const base = process.env.BASE_URL || 'https://pathoplexus.org';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...DEVICE_PROFILES[device] });
  const results = [];
  for (const u of urls) {
    const page = await ctx.newPage();
    const full = u.startsWith('http') ? u : base + u;
    try {
      await page.goto(full, { waitUntil: 'networkidle', timeout: 90000 });
      if (openSearch) await openSearchIfPresent(page);
      await page.waitForTimeout(800);
      const data = await page.evaluate(inPageAudit);
      results.push({ device, requested: full, opened_search: openSearch, ...data });
      console.log(`${device} ${u}: fields<16px=${data.fields.filter(f => f.fontSize < 16).length}/${data.fields.length}, targets=${data.targets.length} <24=${data.targets.filter(t => t.w < 24 || t.h < 24).length} <44=${data.targets.filter(t => t.w < 44 || t.h < 44).length}, near/overlap pairs=${data.pairs.length}, docW=${data.docScrollWidth}/${data.innerWidth}, meta=${data.viewportMeta}`);
    } catch (e) {
      console.log(`${device} ${u}: ERROR ${e.message.split('\n')[0]}`);
      results.push({ device, requested: full, error: e.message.split('\n')[0] });
    }
    await page.close();
  }
  await browser.close();
  if (out) fs.writeFileSync(out, JSON.stringify(results, null, 1));
}

main();
