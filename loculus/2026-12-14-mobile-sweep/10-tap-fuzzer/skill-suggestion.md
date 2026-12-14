# Skill suggestion: interaction fuzzing for mobile overflow

**Name:** `mobile-tap-fuzzer` (or a section of `mobile-web-audit`).

**When it should trigger:** a page "zooms out" or sideways-wobbles on a phone after a tap, swipe or scroll; popups/menus/tooltips may widen the page; a check of a site beyond a page-load crawl.

**Content (concise):**
1. Pass criterion: `document.documentElement.scrollWidth <= document.documentElement.clientWidth`. Do not use `innerWidth` (grows under isMobile) or `visualViewport.scale` (can stay 1 with overflow) as the verdict.
2. For each candidate (button, [role=button], summary, [aria-haspopup], [aria-expanded], [data-tooltip-id], labels, tabs): fresh load, re-tag candidates after each reload (tags are lost on reload), tap, measure, vertical swipe, horizontal scroller set/swipe, close attempt. Skip anything with an href to another page, and anything whose text matches submit/download/delete/etc.
3. Scroller probe: for each horizontal scroller with tooltip triggers, scroll to a position that shows a trigger, tap it, check the tooltip is visible, scroll back to 0, measure.
4. Detect navigation by path, not URL (sorts and pagination change the URL). Close and count NEW-TAB separately.
5. Treat a tap that times out as UNTAPPED with the covering element, never "ok".

**Scripts to ship:** `10-tap-fuzzer/fuzz.js` (config block: pages, devices, selectors, blacklist; modes `--page`, `--tip-only`, `--device 360|390|412`). Uses Playwright `devices['iPhone 13']`, `devices['Pixel 7']`, and a 360x740 Android profile.

**Gotchas found in building it:**
- `page.evaluate` takes one argument; pass an object.
- A page reload drops any DOM attribute set by the page's JS, so re-tag after every reload.
- A table-row tap on phones may `window.open`; close popups and classify NEW-TAB, do not treat as a failed tap.
- Sampling by DOM order picks the wrong representatives; pick triggers that are visible at some scroll position.
- Tall popups fail a "fully in viewport" test that uses only the viewport height; check horizontal clipping separately.
