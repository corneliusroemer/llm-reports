# Skill suggestion: mobile-web-probe (Playwright mobile measurement)

**Name:** `mobile-web-probe`

**Trigger:** checking a website for mobile layout or touch bugs: horizontal overflow or zoom-out on a phone, tap-target size, touch drag or swipe, tap versus click behaviour, overlays that cannot be closed or scrolled, orientation changes. Also when asked to "test at 360/390/412px".

**Content:**

1. Setup. `require('playwright')` works from any directory with the preinstalled Chromium. Do not run `playwright install`. Devices: `devices['Pixel 7']`, `devices['iPhone 13']` (Chromium only, no WebKit, so an approximation), and `{ viewport:{width:360,height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:3 }`.

2. Overflow and zoom. Load the page, then read `document.documentElement.scrollWidth`, `innerWidth`, `visualViewport.scale`. A `scrollWidth` above `innerWidth` on a phone means a zoom-out. Find the culprit as the element whose `getBoundingClientRect().right > innerWidth`.

3. Tap sizes. Read `getBoundingClientRect()` for buttons, checkboxes and labels. Flag anything under 44px.

4. Real taps. Use `locator.tap()`. Listen for `page.on('popup')` to detect new tabs.

5. Touch drag and swipe. Playwright only supports tap, so use CDP:
```js
const cdp = await page.context().newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent',
  { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
await touch('touchStart', x0, y0);
for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + i*12, y0); await page.waitForTimeout(30); }
await touch('touchEnd', 0, 0);
```
Always run a mouse-drag control on desktop. A handler bound only to `onMouseDown` passes the mouse control and fails the touch test. The Loculus pinned scrollbar was found this way: touch 0 to 0, mouse 0 to 249.

6. Orientation. `page.setViewportSize({width:740,height:360})`, then re-measure. Check fixed elements re-align.

7. Limits to state in any report: Chromium is not WebKit; pinch-zoom cannot be emulated; iOS toolbar behaviour is unverified.

**Scripts to ship with it** (in `01-search-table/`):
- `probe.js` (overflow, pinned bar, tap sizes; args: url, device key, out prefix)
- `pinned.js` (fixed-element geometry across orientation changes)
- `thumb.js` (CDP touch drag and swipe) and `thumb-mouse.js` (desktop mouse control)
- `interact.js` (tap checkbox, sort, row; records popups)
- `modal.js` (open a dialog, check close buttons inside the viewport, tap close)
