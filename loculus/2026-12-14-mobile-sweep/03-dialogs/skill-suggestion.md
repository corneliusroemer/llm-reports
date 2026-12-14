# Skill suggestion: mobile overflow and dialog measurement (Playwright)

Name: `mobile-layout-probe`
Trigger: checking a web page for mobile layout bugs (document overflow, zoom-out, modals that cannot scroll or close, small tap targets) at 360/390/412 px, or driving Headless UI dialogs/menus in Playwright.

Ship with the skill: `03-dialogs/lib.js` (device map, `docState`, `dialogState`), plus `03-dialogs/dl-full.js` as an example of a per-dialog pass.

Core technique:
1. Load the page with `devices['Pixel 7']` / `devices['iPhone 13']` (Chromium only here), or a custom 360x740 `isMobile`+`hasTouch` context.
2. `docState`: compare `document.documentElement.scrollWidth` to `innerWidth`; `visualViewport.scale` shows zoom-out.
3. Open dialogs with `locator.evaluate(el => el.click())`, not `tap()`. `tap()` scrolls the trigger into view, which resets page scroll and hides the trigger.
4. Radio/checkbox rows: click the `input` directly. A `tap()` on the centre of a `<label>` that wraps a button hits the nested button.
5. `dialogState`: only count `[role=dialog]` elements whose `h3`/`h2` has `getClientRects().length > 0`. Closed Headless UI dialogs stay in the DOM with a 0-height root.
6. Background-scroll test: scroll the page to 400, open, `mouse.wheel` over the overlay, and confirm `scrollY` stays 400. Overlay scroll range is expected; page scroll is the leak.
7. Read a `<a>`/`<button>` `href` or `aria-disabled` state with `evaluate`; do not click download anchors.

Gotchas:
- Opening a dialog via `tap()` on an element below the fold scrolls the page to top, which looks like a bug and is not one.
- A `min-w-[1000px]` spacer in a dialog is clipped by `overflow-hidden`; measure the panel, not the spacer.
- Native `confirm()`/`alert()` are dismissed by Playwright unless a `dialog` listener is attached. Use `d.accept()` to reach the next step.
- `window.open` from link-outs opens external tabs; avoid clicking them, or inspect the modal that precedes them.
