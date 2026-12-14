// Shared helpers for agent 14 (viewport and input edge cases). Read-only browsing only.
const { chromium, devices } = require('playwright');

const BASE = 'https://pathoplexus.org';
const IPHONE_UA = devices['iPhone 13'].userAgent;
const ANDROID_UA = devices['Pixel 7'].userAgent;
const IPAD_UA = devices['iPad (gen 7)'].userAgent;

function ctxOpts(spec) {
  return {
    viewport: { width: spec.w, height: spec.h },
    isMobile: !!spec.mobile,
    hasTouch: !!spec.touch,
    deviceScaleFactor: spec.dsf || 2,
    userAgent: spec.ua || undefined,
    colorScheme: spec.dark ? 'dark' : undefined,
    reducedMotion: spec.reduceMotion ? 'reduce' : undefined,
  };
}

async function open(spec) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(ctxOpts(spec));
  if (spec.screenW) {
    // Emulate the monitor/device screen size that Table.tsx reads via window.screen.width.
    await ctx.addInitScript((sw) => {
      Object.defineProperty(screen, 'width', { get: () => sw, configurable: true });
    }, spec.screenW);
  }
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  return { browser, ctx, page };
}

// Document-level state plus the elements that stick out past the layout viewport.
async function state(page) {
  return page.evaluate(() => {
    // Measure against the layout viewport (clientWidth), not innerWidth: under isMobile emulation
    // innerWidth grows to the content width when the page overflows, which hides the overflow.
    const iw = document.documentElement.clientWidth;
    const clipped = (el) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) return true;
      }
      return false;
    };
    const label = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
    const offenders = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Skip anything inside a fixed ancestor (off-canvas menus): fixed boxes do not widen the document.
      if (el.closest && (() => { for (let a = el; a; a = a.parentElement) if (getComputedStyle(a).position === 'fixed') return true; return false; })()) continue;
      if (r.right > iw + 1 || r.left < -1) {
        offenders.push({ right: Math.round(r.right), left: Math.round(r.left), inScroller: clipped(el), el: label(el) });
      }
    }
    offenders.sort((a, b) => b.right - a.right);
    const header = document.querySelector('header');
    const hr = header && header.getBoundingClientRect();
    return {
      nominalInnerWidth: innerWidth, clientWidth: iw, innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      scale: Math.round(visualViewport.scale * 100) / 100,
      screenW: screen.width,
      headerBottom: hr ? Math.round(hr.bottom) : null,
      offendersOutsideScroller: offenders.filter(o => !o.inScroller).slice(0, 6),
      offendersInScrollerCount: offenders.filter(o => o.inScroller).length,
    };
  });
}

module.exports = { chromium, devices, BASE, IPHONE_UA, ANDROID_UA, IPAD_UA, open, state, ctxOpts };
