# Skill proposal: `mobile-web-audit` (merged from the eight agents' suggestions)

## Status: installed (updated after round 2)

Installed at `claude-config/skills/mobile-web-audit/` from the proposal below, then revised after round 2 (agents 09–14) and the mistakes ledger (`00-agent-mistakes.md`). The text below is the original round-1 proposal, kept for the record. The installed `SKILL.md` is the current version.

Changes after round 2:
- **Fast path at the top** (five steps): metric; positive control before any negative; load crawl; targeted interactions; prove the fix live.
- **New "Rules that caught real mistakes" section**, one rule per mistake:
  - 0 candidates = failed run, and the agent must wait for a specific element (M9).
  - A timed-out tap is not a tap (M5).
  - Measure the state before the tap (M6).
  - Use targeted sequences, not DOM-order sampling; compare paths, not URLs (M8).
  - Re-find elements after a reload or re-render (M7, 11-I4).
  - Derive routes from `src/pages` (D5).
  - Re-check surprising negatives (D2).
  - Judge severity in context (D3).
  - Wait in the foreground; never self-schedule (P1, P2).
- **Method details:**
  - The width causes seen in this sweep (unsized input, shrink-wrapped Chart.js host, `min-w` in an auto grid track, `flex-1` without `min-w-0`, unanchored menus, absolute tooltip).
  - The min-content clone probe (from 12).
  - Large-text and 320px reflow, the tablet `screen.width` override and the Android-only keyboard check (from 14).
  - The warning that a global 16px input rule can widen layouts at 320.
- **Loculus specifics updated:**
  - The seqset route `/seqsets/PP_SS_<n>[.<v>]`, and public `/<org>/submission/metadataformat`.
  - The overlay pages dir in `pathoplexus/pathoplexus`.
  - Full public downloads are allowed when needed (user ruling).
  - Row tap → new tab is intended.
  - #8128 / PR #8129.
- **Scripts:**
  - `crawl.js` is added, from 09. It already used clientWidth; its column is renamed `layoutWidth`. Output now goes to `$CRAWL_OUT` or the current directory, never the skill dir. `skipRe` now lets `/<org>/submission/metadataformat` through (09's run missed all 17 of those pages). `--control` is verified.
  - `interactions.js` is new, written for the skill instead of shipping 10's `fuzz.js`. It runs targeted `menus` and `scrollerTooltip` sequences with a `waitFor` selector per page. It exits 1 on a flag or on a sequence that tapped nothing. Its default config is a positive control: both pages flag on production.
  - `load-overflow.js` default URLs now include the metadataformat pages.
  - The `lib.js` on-screen check now uses `clientWidth`.
- **Not shipped:**
  - 10's `fuzz.js` (411 lines). Its generic sampling missed the target bug, and the false-positive families it reported need manual triage. It stays in `10-tap-fuzzer/` as reference.
  - 12's `docs-audit.js` and 14's scripts. The skill text covers their useful parts: the min-content probe, the `screen.width` override, the keyboard and large-text checks.
- **Belongs in another skill:** 11's LAPIS regex-length recipe goes to `pathoplexus-lapis`, not here. 13's group enumeration via LAPIS `groupId` aggregation and `backend.pathoplexus.org/groups/<id>` also belongs to `pathoplexus-lapis`. Neither has been added; that skill was not touched.

## Original round-1 proposal


Merged from 01 `mobile-web-probe`, 02 `mobile-web-layout-probe`, 03 `mobile-layout-probe`, 04 `loculus-mobile-overflow-check`, 05 `mobile-overflow-audit`, 06 `mobile-overflow-probe`, 07 `loculus-mobile-ui-audit` and 08 `mobile-overflow-check`. All eight describe the same technique. The split worth keeping is between the generic technique and the Loculus specifics, so the proposal is one skill with a Loculus section, not two skills.

The main correction to every suggestion: they all teach `scrollWidth` vs `innerWidth`, which never fires in Chromium mobile emulation (only 05 noticed). The skill must lead with the clientWidth metric.

## Frontmatter

```yaml
name: mobile-web-audit
description: Checking a website for mobile/phone bugs with Playwright on Chromium - page wider than the screen or zooming out on a phone, sideways wobble, tooltips/menus/popovers that widen the page after a tap, iOS focus zoom from inputs under 16px, tap targets, touch drag/swipe, tap-vs-hover behaviour, drawers and dialogs that cannot close or scroll - and the overflow metric that actually works in mobile emulation. Use whenever asked to test a site "on mobile", "at 360/390/412px", on a Pixel/iPhone profile, or when a page "zooms out on my phone"; covers Loculus/Pathoplexus specifics (routes, read-only rules, known false positives).
```

## Content (body of SKILL.md)

1. **Setup.** `require('playwright')` resolves from any directory, with Chromium preinstalled. Do not run `playwright install`. Profiles: `devices['Pixel 7']` (412), `devices['iPhone 13']` (390, Chromium, so an approximation), and `{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:3}`. State "Chromium, not WebKit" in every report.
2. **Overflow metric (the one that works).** Overflow means `document.documentElement.scrollWidth > document.documentElement.clientWidth`. With `isMobile`, Chromium grows `innerWidth` to the content width, both at load and after a DOM change, and `visualViewport.scale` often stays 1. So `scrollWidth > innerWidth` and `scale < 1` both miss real overflow. Run `metric-control.js` once to see it.
3. **Find the culprit.** Take the outermost elements with `rect.right > clientWidth`, skipping anything that is `position:fixed` or has an ancestor with `overflow-x` auto/scroll/hidden/clip. Off-canvas drawers (Loculus ☰ menu, search drawer) are fixed and show up in naive rect scans without widening the page.
4. **Measure after every interaction, not just on load.** A load-only crawl cannot see tap-triggered overflow (tooltips, menus). Pattern: open the thing, measure, press Escape, measure again.
5. **Prove the fix on the live page.** Inject the candidate CSS (`el.style…` or `page.addStyleTag`) and re-measure. A "fix-checked" finding beats a guessed root cause. Two of this sweep's root causes were corrected this way.
6. **Taps.** Use `locator.tap()` (needs `hasTouch`). If tapping scrolls the page or fails with "outside of the viewport", use `scrollIntoView({block:'center'})` and then `page.touchscreen.tap(x, y)`. To open a dialog without scrolling, use `locator.evaluate(e => e.click())`. Check `elementFromPoint` before tapping a `<label>`: a label that wraps a checkbox toggles it. Use `page.on('popup')` to detect `window.open`. Open collapsed `<details>` before tapping inside them.
7. **Touch drag / swipe.** Playwright has no touch drag, so use CDP `Input.dispatchTouchEvent` (snippet in `touch-drag.js`). Always pair it with a mouse-drag control: a mouse-only handler passes the mouse control and fails the touch test.
8. **iOS focus zoom.** Flag visible `input` (not checkbox/radio/button), `select` and `textarea` with computed `font-size < 16px`. This is inferred: WebKit is not installed, so say so. Tailwind `text-sm` overrides `@tailwindcss/forms`' 16px. With Tailwind v4, utilities are layered, so one unlayered `@media (max-width:639px){input…{font-size:16px}}` rule fixes them all.
9. **Tap targets.** Report against 24px (WCAG 2.2 AA, with the spacing exception) and 44px (AAA/Apple). Aggregate by component; raw counts are dominated by table rows. Treat inline prose links as low.
10. **Dialogs.** Check that the panel fits, the close control is reachable at scrollTop 0, the inner list scrolls, and background scroll does not leak (scroll to 400, wheel over the overlay, `scrollY` stays 400). Closed Headless UI dialogs stay in the DOM with a 0-height root.
11. **Native dialogs.** Playwright auto-dismisses `confirm()`/`alert()` unless a `page.on('dialog')` handler is set.

### Loculus / Pathoplexus specifics
- Read-only on live sites: never log in or submit. Never click Download/Copy/FASTA/TSV or link-out entries.
- Routes: sequences are `/seq/<accession>` (no organism prefix); `/zika` redirects to `/zika/search`; `/auth/login` redirects to Keycloak on another host, so measure the final page.
- Known pages with overflow, for regression checks: `/zika/search` + table tooltip; `/seq/PP_0081VV4.3` ▼ menus; `/docs/how-to/upload-raw-reads`; `/docs/concepts/metadataformat?organism=zika`; `/group/2080`; `/auth/login`.
- react-tooltip 6: the default `positionStrategy` is `absolute`, `openOnClick` is false, and `.react-tooltip` exists only while shown. The search table's `table-tip` is the one absolute public tooltip.
- Mobile row tap on search results calls `window.open` (a new tab), so listen for `popup`.
- Search drawer: open via the "Modify search query" button. Closed state is `translate-y-full`, which `checkVisibility` still counts as visible.
- Issue search: `gh api -X GET search/issues -f q='repo:loculus-project/loculus is:issue <terms>'` (needs `is:issue`/`is:pull-request`).

## Scripts to ship (`scripts/`)
Generalise each to take a URL and a device argument:
- `lib.js`: devices, `measure()` (clientWidth metric and culprit list), `smallInputs()`. From `00-verification/lib.js`.
- `metric-control.js`: shows why innerWidth is blind. From `00-verification/`.
- `load-overflow.js`: URL list × 3 widths, screenshots on overflow. From `00-verification/`; supersedes `08…/crawl.js`, keeping 08's `networkidle` 60s timeout and `finalUrl` recording.
- `menus-overflow.js`: tap every `button[aria-haspopup=menu]` and measure. From the INSDC part of `00-verification/interact.js` and `06…/repro-insdc.js`.
- `touch-drag.js`: CDP touch drag plus mouse control. From `01-search-table/thumb.js` and `thumb-mouse.js`.
- `ui-checks.js`: font sizes, tap targets, near pairs, viewport meta. From `07…/mobile-ui-checks.js` with line 108 switched to `clientWidth` and translate-off-canvas exclusion added; `aggregate.js` alongside.
- Do not ship: `02/drawer.js`, `02/probe.js`, `06/repro-preview-download.js` (didn't reach its target), or `04/measure.js` (too tied to `<main>`, which the Loculus pages don't have).
