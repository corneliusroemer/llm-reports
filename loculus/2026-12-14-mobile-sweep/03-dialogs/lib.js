// Shared helpers for the 03-dialogs sweep. Read-only browsing only.
const { chromium, devices } = require('playwright');

const DEVICES = {
  'android360': { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: devices['Pixel 7'].userAgent },
  'iphone390': { ...devices['iPhone 13'] },
  'pixel412': { ...devices['Pixel 7'] },
};

async function open(dev) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...DEVICES[dev] });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  return { browser, ctx, page };
}

// Document-level state.
async function docState(page) {
  return page.evaluate(() => ({
    innerWidth, innerHeight,
    docScrollW: document.documentElement.scrollWidth,
    scale: visualViewport.scale,
    scrollY: Math.round(window.scrollY),
    bodyOverflow: getComputedStyle(document.body).overflow,
  }));
}

// Measure every visible Headless UI / role=dialog element.
// Returns per-dialog: title, panel rect, overlay scroll metrics, close button, small tap targets, clipped elements, small fonts.
async function dialogState(page) {
  return page.evaluate(() => {
    const out = [];
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    for (const d of dialogs) {
      const r = d.getBoundingClientRect();
      const h = d.querySelector('h3, h2'); if (!h || h.getClientRects().length === 0) continue;
      const title = (d.querySelector('h3, [id$="title"], h2') || {}).textContent || '';
      // panel = nearest descendant with rounded-2xl or the first child with a background
      const panel = d.querySelector('.rounded-2xl') || d.querySelector('[class*="rounded"]');
      const pr = panel ? panel.getBoundingClientRect() : null;
      // overlay scroller: nearest ancestor-or-descendant with overflow-y auto
      const scroller = d.querySelector('.fixed.overflow-y-auto') || d;
      const closeBtn = [...d.querySelectorAll('button')].find(b => b.querySelector('.sr-only') && b.textContent.trim() === 'Close') || [...d.querySelectorAll('button')].find(b => b.querySelector('svg') && /M6 18L18 6/.test(b.innerHTML));
      const cr = closeBtn ? closeBtn.getBoundingClientRect() : null;
      const small = [];
      const clipped = [];
      const smallFont = [];
      for (const el of d.querySelectorAll('button, a, input, select, textarea, label, [role="menuitem"]')) {
        const er = el.getBoundingClientRect();
        if (er.width === 0 || er.height === 0) continue;
        const label = (el.textContent || el.getAttribute('aria-label') || el.name || el.id || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50);
        if (er.height < 44 || er.width < 44) small.push(`${el.tagName.toLowerCase()}[${label}] ${Math.round(er.width)}x${Math.round(er.height)}`);
        if (er.right > innerWidth + 0.5 || er.left < -0.5) clipped.push(`${el.tagName.toLowerCase()}[${label}] L${Math.round(er.left)} R${Math.round(er.right)}`);
        if ((el.tagName === 'SELECT' || el.tagName === 'INPUT' && el.type !== 'checkbox' && el.type !== 'radio') && parseFloat(getComputedStyle(el).fontSize) < 16) smallFont.push(`${el.tagName.toLowerCase()}[${label}] ${getComputedStyle(el).fontSize}`);
      }
      out.push({
        title: title.trim().slice(0, 60),
        rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) },
        panel: pr ? { l: Math.round(pr.left), r: Math.round(pr.right), w: Math.round(pr.width), h: Math.round(pr.height) } : null,
        scrollerScroll: { sw: scroller.scrollWidth, cw: scroller.clientWidth, sh: scroller.scrollHeight, ch: scroller.clientHeight },
        closeBtn: cr ? { l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), w: Math.round(cr.width), h: Math.round(cr.height) } : null,
        small: small.slice(0, 40), smallCount: small.length,
        clipped: clipped.slice(0, 20), clippedCount: clipped.length,
        smallFont: smallFont.slice(0, 10),
      });
    }
    return out;
  });
}

module.exports = { open, docState, dialogState, DEVICES };
