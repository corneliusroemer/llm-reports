Driven by: `08-overflow-crawl-and-test-infra/crawl.js` (crawler, reads `urls.json`), `08-overflow-crawl-and-test-infra/control.js` (positive control), `08-overflow-crawl-and-test-infra/discover.js` and `discover2.js` (URL discovery). Raw data: `08-overflow-crawl-and-test-infra/data/results.jsonl` (219 rows), `data/crawl.log`.

# 08: overflow crawl and mobile test infrastructure

## Summary

- **Overflow crawl: no page overflowed.** 73 URLs at 360, 390 and 412px gave 219 loads. Every load had `documentElement.scrollWidth == innerWidth`, `visualViewport.scale == 1`, and no element extending past the right edge, both on load and after scrolling to the bottom. A positive control on the same setup detects a 600px element at 390px (scrollWidth 608), so the zero result is a real measurement, not a blind spot.
- **No findings to trace to source**, so no `website/src` tracing was needed.
- **The crawl cannot see the known bug class.** The tooltip-on-tap overflow (`#table-tip`, `website/src/components/SearchPage/Table.tsx:275`) appears only after a tap, and this sweep is pages-only. "No overflow on load" must not be read as "no overflow on the search page".
- **Existing mobile coverage: none.** No mobile device, viewport, `isMobile`, `hasTouch` or tap usage exists in Playwright config, specs, or CI. The website has no Playwright config at all.

## Part a: overflow crawl

### Setup
- Chromium with `devices['Pixel 7']` UA and touch, viewport overridden to 360, 390 and 412 px, height 800. `networkidle` (60 s cap), 800 ms settle, measure, scroll to bottom, 600 ms, measure again, scroll back.
- Concurrency 4. Screenshots are saved only for overflowing loads; none were.
- The 360px case uses the Pixel 7 UA with a 360px viewport, not the brief's custom Android object. Same engine and touch flags, different UA string.

### Coverage (73 URLs)
- pathoplexus.org: landing, /seqsets, /about, /about/faq, /about/members, /docs/, /docs/how-to/upload-sequences, /api-documentation, /contact, /browse/select-organism, /auth/login (redirects to Keycloak, measured on the Keycloak page).
- Each of 17 organisms on pathoplexus.org: `/search` and organism landing (`/andv` … `/zika`), 34 URLs. Organisms: andv, chikungunya, cchf, dengue, ebola-bdbv, ebola-sudan, ebola-zaire, hmpv, marburg, measles, mpox, oropouche, rsv-a, rsv-b, west-nile, yellow-fever, zika.
- Sequence pages: 6 on pathoplexus.org (zika x2, mpox, cchf, ebola-sudan, west-nile, andv; one per organism except zika, which has two).
- main.loculus.org: landing, /seqsets, /auth/login (Keycloak), /api-documentation; 7 organisms (cchf, cchf-multi-ref, ebola-sudan, enteroviruses, dummy-organism-with-files, not-aligned-organism, west-nile) × `/search` and landing; 3 sequence pages.

URL discovery came from the live landing page and each organism's search page (`landing-links.json`, `seq-links.json` in the workdir).

### Findings
None. All 219 loads: status 200 (login URLs redirect to Keycloak, which measured clean); `maxOverflowPx = 0`; `visualScale = 1` everywhere.

## Part b: existing mobile test coverage

| Item | Location | What it does |
|---|---|---|
| No mobile project | `integration-tests/playwright.config.ts:44-87` | Projects: `readonly-setup`, `chromium-with-dep`, `firefox-with-dep`, `chromium-without-dep`, `firefox-without-dep`, `cli-tests`. All use `devices['Desktop Chrome']` or `Desktop Firefox` (lines 48, 53, 60, 69, 75, 84). |
| Test-suite filter | `integration-tests/playwright.config.ts:95-110` | `BROWSER` selects projects by name prefix. A new `chromium-mobile-*` project would be picked up by the existing CI `chromium` job. |
| Duplicate-run risk | `integration-tests/playwright.config.ts:70-71` | `chromium-without-dep` runs every non-dependent spec, so a mobile project needs its own `testMatch`/`testIgnore` or every spec runs twice. |
| Viewport/touch in specs | `integration-tests/tests/**` | No `setViewportSize`, `isMobile`, `hasTouch`, `page.tap` or `test.use({...devices})` anywhere (grep, both specs and utils). |
| Hover-only helper | `integration-tests/tests/utils/hover-helpers.ts:12-22` | Uses `page.mouse.move` and `anchor.hover()`. Its only caller is `integration-tests/tests/specs/features/single-submit.spec.ts:56`. Mouse hover does not fire on touch emulation, so that test needs a tap path under a mobile project. |
| Console-error fixture | `integration-tests/tests/fixtures/console-warnings.fixture.ts:21-55` | Fails the test on console errors and warnings (not in the harmless list). Mobile emulation could surface new warnings. |
| Website unit tests | `website/vitest.config.ts:13` | `happy-dom` environment. No layout or viewport checks; happy-dom does not lay out, so overflow cannot be tested there. |
| Website "Playwright" | `.github/workflows/website-playwright-dev-test.yml:56-60` | Only takes two screenshots of `localhost:3000`. Asserts nothing. |
| CI matrix | `.github/workflows/integration-tests.yml:35-44` | `chromium`, `firefox`, `cli`; a PR runs all three when `website/**` or `integration-tests/**` changes (lines 6-30). |
| CI install | `.github/workflows/integration-tests.yml:122` | `npx playwright install --with-deps --only-shell chromium` (plus firefox for firefox). WebKit is never installed. |
| CI run | `.github/workflows/integration-tests.yml:59`, `:127-135` | `timeout-minutes: 45`; `--workers=2`; `BROWSER` and `TEST_SUITE` env. |

Search specs that the known bug class would hit: `integration-tests/tests/specs/features/search/*.dependent.spec.ts` (column visibility, download, search-filtering, active-filters, linkout-modal). Grep finds no tooltip (`table-tip`) and no `.tap(` in any spec, so none exercise a truncated-cell tap.

## Sketch: adding a mobile project and an overflow assertion

**1. Helper** (new file `integration-tests/tests/utils/overflow.ts`):
```ts
import { expect, type Page } from '@playwright/test';

export async function expectNoHorizontalOverflow(page: Page) {
    const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        scale: window.visualViewport?.scale ?? 1,
    }));
    expect(m.scrollWidth, 'document wider than the viewport').toBeLessThanOrEqual(m.innerWidth);
    expect(m.scale, 'page was zoomed out').toBe(1);
}
```

**2. Config** (`integration-tests/playwright.config.ts`, after line 86): one Chromium-only mobile project, scoped to the specs that should run on a phone, and exclude them from the desktop project:
```ts
{
    name: 'chromium-mobile-without-dep',
    use: { ...devices['Pixel 7'] },
    testMatch: /mobile-.*\.spec\.ts$/,
},
```
Add `testIgnore: /mobile-.*\.spec\.ts$/` to `chromium-without-dep` (line 70-71) to avoid double runs. Dependent specs need a second project with `dependencies: [readonlySetupName]`, as `chromium-with-dep` does (lines 52-56). The `BROWSER=chromium` filter (lines 95-110) then picks it up in the existing CI job with no workflow change.

**3. Spec** (`integration-tests/tests/specs/features/mobile-layout.spec.ts`): visit the landing page, one organism search page, one sequence page, and the docs page; call `expectNoHorizontalOverflow` after each `goto` and after opening the search filter panel. To cover the known class, tap a truncated table cell (`td [data-tooltip-id="table-tip"]`) and then call the helper; this is the case that caught the zoom-out.

**4. Tests to run under it:** the list above, plus `landing-page.spec.ts` and `navigation.spec.ts` (touch navigation). Skip the hover-based specs (`hoverRepeatedlyUntilVisible` callers) or give them a tap path.

**CI cost:**
- No new browser install if Chromium only: the same Chromium binary runs the mobile project.
- Added wall time: the mobile specs, split across `--workers=2`. I did not measure spec durations; use the `playwright-report-chromium` artifact timings from a recent run before committing to the scope.
- The chromium job already has a 45-minute timeout (`integration-tests.yml:59`). A large mobile scope could push it over.
- WebKit (iPhone) would need `playwright install webkit` plus Linux WebKit deps. It is not in CI now and is the most expensive option; defer it.

## Checked, no problem
- Overflow at 360, 390 and 412px on all 73 listed URLs (219 loads), on load and after scroll-to-bottom.
- Login URLs redirect to Keycloak on `authentication.pathoplexus.org` and `authentication-main.loculus.org`. Measured clean at all widths. No screenshot, because nothing overflowed.
- No HTTP status above 399 on any load.

## Couldn't check
- **Tap-triggered overflow** (tooltips, popovers, dropdowns, the `#table-tip` case). Excluded by the pages-only rule; the other agents cover taps.
- **Group page.** No `/group/` link appears on the landing, seqsets, or search pages I loaded, so I could not find a URL for it.
- **iPhone / Safari WebKit.** Not installed; `iPhone 13` was not run.
- **Full sequence-page coverage.** Only 9 sequence pages were loaded (6 pathoplexus, 3 main), not every organism's detail variants.
- **Login page visuals.** Redirected to Keycloak; no screenshot was taken since nothing overflowed.
- **Console errors per page.** The crawler records nothing from the console, so I have no console-error data.
