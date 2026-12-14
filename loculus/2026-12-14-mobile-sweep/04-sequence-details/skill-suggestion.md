# Skill suggestion: mobile overflow measurement for Loculus pages

**Name:** `loculus-mobile-overflow-check`

**Trigger:** asked to check a Loculus/Pathoplexus page on a phone or small viewport for horizontal overflow, zoom-out, or mobile layout bugs. Also when a dropdown, tooltip or modal is suspected of widening the document.

**Mechanism to check (not the rect):** `document.documentElement.scrollWidth` vs `innerWidth` and `visualViewport.scale`, after every state change. Rect-based checks give false positives from off-canvas drawers (`.fixed`), so exclude `.fixed`, `header` and `nav`. Open Headless UI menus (`button[aria-haspopup=menu]`), since panels are only mounted when open, and measure the `[role=menu]` panel right edge against innerWidth. A widened innerWidth in the same snapshot means the page has zoomed out.

**Devices:** Pixel 7 (`devices['Pixel 7']`), iPhone 13 (Chromium, approximate), and `{viewport:{width:360,height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:3}`.

**Rules:** never click Download, Copy or FASTA/TSV links (they start downloads or write the clipboard). Step through `<select>` options with `selectOption`, not clicks.

**Runnable:**
```sh
cd <workdir>
node measure.js pixel7 zika1 https://pathoplexus.org/seq/PP_0081VV4.3   # writes results/pixel7-zika1.json
node menushot.js                                                       # open-menu before/during/after
python3 compact.py                                                     # summary table
```

**Ship with the skill:** `04-sequence-details/measure.js` (generic: takes device, slug, URL; it is tied to sequence-page selectors, so keep the `snap()` function and the menu/tab steps), `04-sequence-details/menushot.js`, `04-sequence-details/compact.py`.

**Gotchas:** `measure.js` `smallButtons`/`longStrings` return empty on pages without `<main>`. Playwright `page.tap` needs `hasTouch`. `Show more` stops at 3 per page to keep runs short.
