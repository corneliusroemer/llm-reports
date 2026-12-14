# Skill suggestion: mobile-overflow-audit

**Name:** `mobile-overflow-audit`
**Trigger:** checking a website page for mobile layout bugs: horizontal overflow, zoom-out on phones, iOS input zoom, off-canvas menus, tap-target sizes.

## Technique (what worked)
1. Use `page.goto` with a mobile context at 360, 390 and 412 px (`isMobile`, `hasTouch`). Then measure `document.documentElement.scrollWidth` against the requested width. Do not use `innerWidth` alone: Chromium widens the layout viewport to the content, so `innerWidth` grows with the overflow (the Keycloak page read 380/410/432 for requests of 360/390/412). Compare against the requested width instead.
2. Offending element = any element with `getBoundingClientRect().right > width`, excluding ones clipped by an ancestor with `overflow-x` hidden/auto/scroll/clip.
3. False positives to ignore: the Loculus sandwich menu is `fixed` and `translate-x-full` when closed. It lists about 89 offenders but does not change `scrollWidth`. Only trust a finding when `scrollWidth > width`. Skip `fixed` elements that are off-canvas. Also exclude `closest('.fixed.top-0.right-0')`.
4. Input zoom: flag visible `input/select/textarea` (not checkbox/radio/button) with computed `font-size < 16px`. Visibility must use `getBoundingClientRect` plus `display`/`visibility`; the translated menu input passes a naive check.
5. Tap target: flag visible `a/button` under 32 px in either dimension. Inline prose links are about 19-20 px tall; treat them as low.

## Runnable
- `05-nav-and-pages/overflow.js`: all pages at three widths (set `BASE`, `OUT`).
- `05-nav-and-pages/nav-interact.js`: sandwich menu open/close, body scroll lock, tap sizes, accession input font size.
- `05-nav-and-pages/docs-check.js`: docs pages, visible small inputs, wide `pre`/`table`.
- `05-nav-and-pages/login-probe2.js`: finds the element widening a page (for pages on another host).
- `05-nav-and-pages/metadataformat-probe.js`: finds the element widening a page, excluding the off-canvas menu.

Ship `overflow.js` and `metadataformat-probe.js` (generalised to take a URL argument) with the skill.

## Gotchas
- Sequence pages are at `/seq/<accession>`, not `/<organism>/seq/...`. `/zika` redirects to `/zika/search`.
- The header accession box and the docs search are visible-in-DOM inside the closed menu. Use `:visible` or the bounding box, not testid lookup alone.
- `/auth/login` redirects to Keycloak on another host, so measure that host's elements.
- WebKit is not installed here, so iPhone results are Chromium approximations.
