# Skill suggestion: mobile-browser overflow and tap checks on pathoplexus.org

**Name:** `mobile-overflow-probe`

**Trigger:** asked to check a Loculus/Pathoplexus page for mobile layout bugs, zoom-out on phones, tooltips or dropdowns that widen the page, or tap-only behaviour.

**Content (concise):**
1. Emulate devices with Playwright from any dir (`require('playwright')`). Do not run `playwright install`. Use `devices['Pixel 7']`, `devices['iPhone 13']` (Chromium approximation), and `{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:3}`.
2. Measure before and after each interaction: `document.documentElement.scrollWidth` vs `innerWidth`, and `visualViewport.scale`. A scroll width above innerWidth means the page widened, and the scale drops below 1.
3. Find the offender: elements with `getBoundingClientRect().right > innerWidth` whose computed position is not `fixed`. Fixed off-canvas drawers always show up here but do not widen the page, so exclude them.
4. Interact with taps: use `scrollIntoView({block:'center'})`, then `page.touchscreen.tap(centerX, centerY)`. `locator.tap()` fails with "outside of the viewport" on some pages.
5. Routes: sequence details is `/seq/<accession>` with no organism prefix (`/zika/seq/...` is 404).
6. react-tooltip 6.0.13 renders `.react-tooltip` only while shown, with class `react-tooltip__show`. Default `positionStrategy` is `absolute`, `openOnClick` is false.
7. Check existing issues first with `gh api -X GET search/issues -f q='repo:loculus-project/loculus is:issue <terms>'`.

**Scripts to ship with it:** `06-floating-ui-review/repro-insdc.js` (pattern for measuring menu tap overflow, including the offender list), `repro-tooltips.js` (tap each anchor, check `.react-tooltip__show`). Skip `repro-preview-download.js`: it did not reach its target.
