// Shared helpers for the verification pass.
// Overflow metric: documentElement.scrollWidth vs documentElement.clientWidth (= requested width).
// innerWidth is NOT usable in Chromium mobile emulation: it grows with the content (see metric-control.js).
const { chromium, devices } = require('playwright');
const DEVICES = {
  pixel7: devices['Pixel 7'],
  iphone13: devices['iPhone 13'],
  android360: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
};
const measure = (page) => page.evaluate(() => {
  const de = document.documentElement, cw = de.clientWidth;
  const off = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= cw + 0.5) continue;
    let fixed = false, clipped = false;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.position === 'fixed') { fixed = true; break; }
      if (a !== el && /(auto|scroll|hidden|clip)/.test(cs.overflowX)) { clipped = true; break; }
    }
    if (!fixed && !clipped) off.push(el);
  }
  const set = new Set(off);
  const outer = off.filter(e => { for (let a = e.parentElement; a; a = a.parentElement) if (set.has(a)) return false; return true; });
  const d = e => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className && e.className.baseVal === undefined ? e.className : '').trim().split(/\s+/).slice(0, 5).join('.')} [${Math.round(r.left)}..${Math.round(r.right)}] "${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`; };
  return { cw, sw: de.scrollWidth, iw: innerWidth, scale: +visualViewport.scale.toFixed(3), over: de.scrollWidth - cw, offenders: outer.slice(0, 6).map(d) };
});
// visible text-entry controls under 16px
const smallInputs = (page) => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('input,select,textarea')) {
    if (['checkbox', 'radio', 'button', 'submit', 'hidden', 'range', 'file', 'image', 'reset'].includes(el.type)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    let hidden = false;
    for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden') { hidden = true; break; } }
    if (hidden) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    out.push({ fs, tag: el.tagName.toLowerCase(), type: el.type, name: el.name || el.id || el.placeholder || el.getAttribute('aria-label') || '', cls: String(el.className).slice(0, 80), onscreen: r.right > 0 && r.left < innerWidth });
  }
  return out;
});
module.exports = { chromium, devices, DEVICES, measure, smallInputs };
