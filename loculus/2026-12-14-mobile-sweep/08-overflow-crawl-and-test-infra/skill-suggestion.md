# Skill suggestion: mobile-overflow-check

**Name:** `mobile-overflow-check`

**Trigger:** checking a website for mobile layout bugs: horizontal overflow, page zoom-out or sideways wobble on a phone, "page is wider than the screen", or any request to sweep URLs at 360/390/412px.

**Ships with it:** `crawl.js` (overflow crawler), `urls.json` (URL list, edit per site), `control.js` (positive control). Copy them into a scratch dir and run with `node crawl.js` (needs `require('playwright')` resolvable, which it is in this container).

## Technique

1. Emulate a phone: `devices['Pixel 7']` with `viewport: { width: W, height: 800 }`. Chromium only; WebKit is not installed here.
2. Load with `waitUntil: 'networkidle'`, wait about 800 ms, then measure:
   - `document.documentElement.scrollWidth` against `window.innerWidth` (the overflow test)
   - `visualViewport.scale` (1 means no pinch-zoom has happened)
   - The outermost elements with `getBoundingClientRect().right > innerWidth`, with tag, class, text and whether an `overflow-x` ancestor clips them. Clipped elements do not widen the document.
3. Scroll to the bottom and measure again, since lazy content can widen the page late.
4. Run `control.js` first. It sets a 600px div at 390px and must report scrollWidth 608. If it does not, the measurement is broken.

## Gotchas

- Load-time measurement misses overflow that only appears after a tap, such as a tooltip or popover opened on a truncated cell. Tap the interactive element, then measure again. Do not rely on a load-only pass to clear a page.
- Use a real `ScrollContainer`-style scroller check: an element inside `overflow-x: auto` does not widen `documentElement.scrollWidth`, so a clean number does not mean the element is clean.
- `networkidle` can time out on pages with polling. Use a 60 s timeout and record the error rather than dropping the row.
- The login URL redirects to Keycloak on another host. Measure the final page, and record `finalUrl`.
