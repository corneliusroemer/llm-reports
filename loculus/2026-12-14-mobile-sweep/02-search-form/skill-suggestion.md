Proposed skill name: `mobile-web-layout-probe`

When it should trigger: when checking a responsive web UI for mobile problems: horizontal overflow or zoom-out on phones, off-canvas drawers or modals, font sizes on inputs (iOS focus zoom), tap-target sizes, tooltips or comboboxes overflowing the viewport. Trigger words: mobile, phone, viewport, iOS zoom, off-canvas, drawer, tooltip on mobile.

Content:
1. Devices: `devices['Pixel 7']` (412 px), `devices['iPhone 13']` (390 px; Chromium approximation, WebKit not installed), and a 360 px Android: `{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:3}`. Run from any directory with `require('playwright')`. Do not run `playwright install`.
2. Overflow check after every interaction: `documentElement.scrollWidth` vs `innerWidth`, and `visualViewport.scale`. Anything with `rect.right > innerWidth` is the offender.
3. Open drawers with `page.getByRole('button', {name})`. Use `tap()`, not `click()`.
4. Gotcha: closing an off-canvas drawer by clicking `(5,5)` hits the overlay strip and closes the drawer, so later steps fail with "outside of the viewport". Re-open the drawer before each step, or dismiss by clicking a heading inside the drawer.
5. Gotcha: collapsed `<details>` make their controls invisible to `tap()`, which then times out. Set `details.open = true` first when a test needs them.
6. Gotcha: react-tooltip triggers may be a `<label>` wrapping a checkbox (tapping toggles the checkbox) or an SVG child whose `data-tooltip-id` is on the parent. Check `document.elementFromPoint` at the trigger's centre before tapping.
7. Font-size check: `getComputedStyle(el).fontSize` for every `input,select,textarea` in the drawer; flag below 16px.

Scripts to ship with it: `02-search-form/form.js` (full sweep for one org and device; this is the main reusable one), `02-search-form/targeted.js` (date pickers, mutation input, info-icon tooltip). `probe.js` and `drawer.js` are first-pass versions; skip them.
