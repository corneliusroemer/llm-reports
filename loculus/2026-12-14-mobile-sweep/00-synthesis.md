Scripts run for this synthesis (all in `00-verification/`).
- Round 1: `metric-control.js`, `load-overflow.js`, `interact.js`, `metatable-cause.js`, `metatable-fixcheck.js`, `group-fixcheck.js`, `login-cause.js`, `fonts.js`, `fonts-fixcheck.js`, `negatives-recheck.js`, `seq-states-recheck.js`, plus reruns of `00-tooltip-scroll-zoom/repro.js` and `01-search-table/thumb.js`.
- Round 2: `round2.js` (→ `round2.jsonl`), `bigtext-fixcheck.js`, `fontrule-sidefx.js`, `seqset-missing.js`, and the skill's new `scripts/interactions.js` as a positive control.
- Each script writes a `.jsonl`/`.out` file of the same name. Shared helpers are in `00-verification/lib.js`; screenshots are in `00-verification/shots/`.
- All runs were on 2026-12-14 against live pathoplexus.org, read-only, in Chromium (no WebKit).

# Loculus mobile sweep (rounds 1 and 2, agents 01–14): synthesis

## Summary

- **Five load- or tap-triggered page-widening bugs on reader pages.** On a phone, each makes the page wider than the screen, so it zooms out. All five are verified, and each has a fix I tested by injecting it into the live page:
  - the search-table tooltip (issue #8128, draft PR #8129);
  - the "▼" accession link menu on `/seq/` pages;
  - the metadata-field table on the raw-reads docs, the metadataformat docs and all 17 `/<org>/submission/metadataformat` pages;
  - the chart card on every `/group/<id>` page (the chart also never resizes);
  - at 320px with large text: the landing page and the docs search box.
- **iOS focus zoom.** Every text-entry control on the reader path is 14px (15px on /contact), and iOS zooms the page when a field under 16px gets focus. One CSS rule fixes all of them, but on its own it pushes the docs search 21px past the edge at 320px. It must ship together with `min-w-0` on the docs search input; with that added, I measured no overflow on the four pages I checked at 320 and 360. The zoom itself is inferred from computed style, since WebKit is not installed.
- **Touch-only problems (verified).** The search-form help tooltips can't be opened by tap, and the "strict" help label flips the filter instead. The table scrollbar thumb ignores finger drags.
- **Dropped per user ruling** (`00-user-decisions.md`). A row tap on a phone opening a new tab is intended, so it is now a design note. That includes the tablet orientation flip.
- **Round 2 re-detected every round-1 finding it touched** (table below). It added:
  - the 17 metadataformat pages (09 crawl, 12);
  - every group page, plus the chart never resizing (09, 13);
  - large-text reflow (14);
  - incidental hygiene issues: agent-instruction `.md` files and `/-testpage` served publicly, and missing seqsets returning HTTP 200.
- **Method.**
  - Overflow means `scrollWidth > documentElement.clientWidth`. `innerWidth` and `visualViewport.scale` both hide it.
  - A generic tap fuzzer missed the table-tooltip bug. Only the targeted sequence (scroll right → tap → scroll back) finds it.
  - Agent mistakes are logged in `00-agent-mistakes.md`; the lessons are folded into the installed `mobile-web-audit` skill.

## Which negatives hold (overflow metric audit)

Under `isMobile`, `window.innerWidth` grows to the content width, so `scrollWidth > innerWidth` reads "equal" on an overflowing page. `visualViewport.scale` stays 1 for load-time overflow: 600px at 390 gives scale 1 in `metric-control.js`, and the Keycloak login page is 20px over at scale 1. Scale only dropped for the tap-opened popups (0.37–0.95). It is corroboration, never a pass criterion.

| agent | compared against | status of its "no overflow" negatives |
|---|---|---|
| 01 | innerWidth (+scale) | Load, Customize columns and Tools menu re-measured: hold. Orientation and 360px pagination: unverified. |
| 02 | innerWidth (+scale) | Drawer and combobox re-measured: hold. 14 also measured the drawer at 320/390, clean. Date popup and modals: unverified. |
| 03 | innerWidth (+scale) | Download dialog, columns modal and Tools menu re-measured: hold. Search-docs, link-out and choose-fields dialogs: unverified (all fixed overlays). |
| 04 | innerWidth (+scale) | All sequence-page states on 4 records at 360/412 re-measured: hold. 11 extended this to 17 extreme records with clientWidth. |
| 05 | requested width (correct) | Valid. |
| 06 | innerWidth | Download-menu negative used nominal width: valid. Fixed-tooltip negatives are code-level. |
| 07 | innerWidth | Covered by 08 re-scored, 09 and 12: hold. |
| 08 | innerWidth | Pass/fail was blind. Re-scored from its stored `clientWidth`: only `/auth/login` overflows. Superseded by 09 (257 URLs, clientWidth). |
| 09–14 | clientWidth (correct) | Valid. 10 and 11 ran positive controls. 09 skipped `/submission/*`, so it missed the 17 metadataformat pages that 12 found. |

## Ranked mobile findings (reader impact first)

"Verified" means I reproduced it myself. "Fix-checked" means the suggested fix was injected into the live page and removed the overflow.

| rank | sev | page / URL | device(s) | symptom | measured evidence | root cause (file:line, loculus `website/src` unless noted) | suggested fix | verified? | issue | found by → re-detected by |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | high | `/<org>/search` results table | all phones | Scroll the table right, tap a truncated cell, scroll back: the open tooltip sits off-screen and the page zooms out | 412→670 (scale 0.61) in `repro.js`; 10 saw up to 970 (scale 0.425); `interactions.js`: +310px at 360, +258 at 412 | `components/SearchPage/Table.tsx:275`: react-tooltip default `absolute`, outside the `overflow-x-scroll` element | `positionStrategy='fixed'` + `globalCloseEvents={{ scroll: true }}` | verified | **#8128** (open); **draft PR #8129** (this fix, `preview` label, Table.tsx +9/-3); history #6837, #7850 | brief → 10 T1, 11-B |
| 2 | high (inferred, iOS) | Every page: header accession box (in ☰ menu on phones), search drawer (all fields), docs search (all 112 docs/about loads), seq-page gene/segment `Select`, organism-section select, allowed-values search | all, iOS Safari only | Focusing a field zooms the page | `fonts.js`: drawer 14 controls at 14px; docs, raw-reads and seq pages at 14px; /contact 15px | `text-sm` over `@tailwindcss/forms`' 16px: `Navigation/AccessionSearchBox.tsx:98`, `Navigation/DocsSearch.tsx:100`, `common/Select.tsx:6`, `Navigation/OrganismSubmenu.astro:60`, `SearchPage/fields/TextField.tsx:173`, `MultiChoiceAutoCompleteField.tsx:143`, `SingleChoiceAutoCompleteField.tsx:101`, `MutationField.tsx:109`, rsuite `.rs-input`, `OrganismMetadataTable/OrganismMetadataTable.tsx:354` | One rule in `styles/base.css` **plus** `min-w-0` on the DocsSearch input; see Fix 1 | computed style verified; side effects measured | new | 02, 03, 04, 05, 07 → 12 F4 |
| 3 | high | `/seq/<acc>` with an INSDC/BioProject/BioSample/GCA value | 360, 390, 412 | Tapping ▼ opens a 192px menu past the right edge; page zooms out | panel right 394–401 @360, 410–449 @390, 444–463 @412; scale 0.87–0.95. Same on all 17 extreme records (11), so it does not depend on value length | `SequenceDetailsPage/LinkWithMenuComponent.tsx:41` (`absolute left-0 w-48`, no `anchor`); also used in `VersionDiff/DiffFieldValue.tsx:76` | `anchor={{ to: 'bottom start', gap: 4, padding: 8 }}` (as #7036 did for `LinkOutMenu.tsx:224`) | verified | new (#8129 names it as out of scope) | 04, 06 → 10 T2, 11-A |
| 4 | med | Metadata-field table: `/docs/how-to/upload-raw-reads`, `/docs/concepts/metadataformat?organism=<org>`, **all 17** `/<org>/submission/metadataformat` | 360, 390, 412 | Page wider than the screen on load | 475–477px at 360 (scale 0.76) and 412; I re-checked andv, mpox, rsv-a, measles and zika | Allowed-values `<input>` at `OrganismMetadataTable.tsx:354` has no width class (default size, ~236px), which pins the Description column of the `table-auto` table (`:398`, no scroll wrapper) | `w-full min-w-0` + `size={1}` on the input (→ 360 on every page tested); `overflow-x-auto` wrapper as a guard. Land before Fix 1 (16px text widens the table: 475→505) | verified, fix-checked | new | 05 (cause corrected here) → 09, 12 F1/F2 (17 pages) |
| 5 | med | **Every** `/group/<id>` page (checked 2080, 1, 539, 2410; 13 checked 13 groups) | 360, 390, 412 | Page 428px wide on load; the chart also never resizes (302px at 740 and 1280) | sw 428 at 360 and 412 for all 4 ids; canvas 300 at 360/412, 302 at 740/1280. With fix: sw = cw, canvas 184/236/564/592 | `User/GroupPage.tsx:260`: card `mx-auto` in a flex-col parent shrink-wraps the Chart.js canvas (300px default) from `User/CumulativeSubmissionsChart.tsx:129` | `w-full` on the card (optionally `px-4 sm:px-10` for chart room) | verified, fix-checked | new (#7027 open: overlapping labels on the same chart) | 05 → 09 (10 groups), 10 L2, 13 G1/G2 |
| 6 | med | Search drawer: multi-field "?" and date-range "strict" label | 360, 412 | Help can't be opened by tap; tapping the strict help label flips the filter | tap on label: checkbox true→false, no tooltip; "?" tap: no tooltip; desktop hover shows both | `utils/CustomTooltip.tsx:6` (no `openOnClick`); `SearchPage/fields/DateRangeField.tsx:116` (`<label data-tooltip-id>` wraps the checkbox) | Separate ⓘ trigger from the label; tap-open tooltips (PR #6427 does only the latter) | verified | PR #6427 (open) | 02, 06 |
| 7 | med (a11y) | Large text (root 20px) at 320: landing `/`, every docs page (docs search) | 320 (landing also +13 at 360) | Page wider than the screen | landing +52 at 320; docs +68 at 320, +28 at 360. Clean at 390 | Landing: `min-w-[14rem]` on the "Dataset" stats block in an auto grid track, in **pathoplexus** `monorepo/website/src/pages/index.astro:73`. Docs: `Navigation/DocsSearch.tsx:100` `flex-1` input without `min-w-0` | Landing: drop the min width below `sm` (`sm:min-w-[14rem]`) → 0. Docs: `min-w-0 w-full` on the input → 0 (same change as Fix 1) | verified, fix-checked | new | 14 V1/V2/V6 |
| 8 | low | `/auth/login` (Keycloak, both sites) | 360, 390, 412 | 20px too wide | 380/410/432; `#kc-info` margin −40px; margin 0 → clean | Keycloak base `login.css` `#kc-info { margin: 20px -40px -30px }`, rendered by `keycloak/keycloakify/src/login/Template.tsx:176` | Override the side margins in keycloakify `index.css` | verified | new | 05, 07 → 08 (re-scored), 09 |
| 9 | low | Pinned table scrollbar | phones | Finger-drag on the thumb does nothing (swiping the table works) | `thumb.js`: 0→0 touch vs body swipe 0→135; 14: touch 400→400, mouse 400→0 | `SearchPage/ScrollContainer.tsx:74,117`: mouse-only handlers | Pointer events + `setPointerCapture`, `touch-action:none` on the thumb | verified | new | 01 → 14 V5 |
| 10 | low | `/docs/concepts/metadataformat` (no organism selected) | 360 | 6px too wide | 366/360; organism `<select>` | `OrganismMetadataTable/OrganismMetadataTableSelector.tsx:45` | `w-full max-w-full` | verified | new | 05 → 09, 12 F3 |
| 11 | low | `/contact` | all | Fields at 15px (iOS focus zoom) | 4 inputs + textarea at 15px | Zoho Desk embed on the Pathoplexus contact page, not in Loculus | 16px in the embed's CSS if configurable | computed verified | new | 05 |
| 12 | low | Search drawer | phones | No close button; closes only via the overlay strip | 02 | `SearchPage/SearchForm.tsx:297-305` | Close button in the "Search query" row | code-confirmed | new | 02 |
| 13 | low | Tap targets: pager 32px, Tools items 36px, dialog X 24px, table checkbox 16px / links 17px (row is tappable), header icons 20px, "Show more"/"(history)" 20px, date-picker days 24px, docs menu toggle 24px | all | Under 44px | 01, 03, 04, 05, 07, 02, 12 F5 | e.g. `common/Pagination.tsx:48`, `common/BaseDialog.tsx:50`, `Navigation/DocsMenu.tsx` | Pad icon buttons (`p-2 -m-2`) | spot-checked in code | new | several |
| 14 | low | Mutation-search docs dialog | 360, 412 | Close X 8px past the panel edge | 03 | `SearchPage/DisplaySearchDocs.tsx:45,49` (panel lacks `relative`) | Add `relative` | code-consistent | new | 03 |
| 15 | low | Pinned bar overlaps last visible row | 412 | 3–4px strip not tappable | 01 | `ScrollContainer.tsx:166-176` | `pointer-events-none` track | unverified | new | 01 |
| 16 | low / design | Landscape: header + organism submenu take 27–38% of the first screen; no `motion-reduce` on off-canvas transitions; no dark mode (nothing breaks) | landscape; any | Design | 14 V7–V9 | `layouts/BaseLayout.astro:81`; `SandwichMenu.tsx:46`; `styles/base.css:16` | Optional | unverified | new | 14 |
| 17 | cosmetic | Seq page: tabs wrap to 3 rows, 100-char viewer lines, header 8px over its box | all | — | 04 | `common/BoxWithTabs.tsx:13,22`; `SequenceViewer.tsx:11`; `SequencesDataTableTitle.astro:17` | Optional | unverified | new | 04 |
| — | info | Mobile version picker | — | known | — | `SequenceEntryHistoryMenu.tsx:81` | — | not re-tested | #4690 open | 04 |

Design notes, not bugs:
- **Row tap opens a new tab on phones** (`Table.tsx:236-245`). This is intended per the user. Same-tab navigation, with long-press for a new tab, would follow common web guidance. The rule keys on `screen.width`, so an iPad gets a new tab in portrait and the preview in landscape (14 V4).
- On a phone, tapping a truncated cell to read its tooltip also counts as a row tap, so it opens the sequence in a new tab too (`interactions.js` saw 1 popup per tooltip tap).

Dropped or downgraded:
- Row-tap new tab (user ruling).
- 06 I3 (tooltips render on desktop hover).
- 07 T4/T5 med → low.
- 01 S1 med → low.
- 12 F1/F2 "high" → med: a reference page, but zoomed out on load.
- 13 G1 "high" → med: group pages are reached less often than search and sequence pages.
- 14 V1 med kept, as an accessibility case.
- 10's POPUP-OFFSCREEN flags for tall popups and its NAVIGATED flags for sort/pagination are false positives, by its own account.

## Fixes that cover several findings

1. **Input font size** (ranks 2, 7-docs, 11-adjacent). In `website/src/styles/base.css`, outside any `@layer` (Tailwind v4 utilities are layered, so this wins without `!important`):
   ```css
   @media (max-width: 639px) { input:not([type=checkbox]):not([type=radio]), select, textarea { font-size: 16px; } }
   ```
   Add `min-w-0` to the DocsSearch input (`DocsSearch.tsx:100`) in the same change. Without it, the rule makes the docs search 21px too wide at 320 (`fontrule-sidefx.js`); with it, all four pages checked are clean at 320 and 360. Injected live: drawer 14 → 0 controls under 16px, docs page 6 → 0, menu 14 → 0. Land Fix 3 first. Per-component alternative: `text-base sm:text-sm`, the idiom the combobox option lists already use (`SingleChoiceAutoCompleteField.tsx:131`).
2. **Floating panels: anchored or fixed** (ranks 1, 3). PR #8129 covers the tooltip. `LinkWithMenuComponent` is the remaining public unanchored panel. Logged-in leftovers with the same pattern: `ColumnMappingModal.tsx:97` and `ReviewPage.tsx:254`. A lint rule (`no-restricted-syntax`: `<MenuItems>` without `anchor`, react-tooltip `<Tooltip>` without `positionStrategy`) prevents recurrence without needing test data.
3. **Metadata table** (rank 4): one input class fixes 19+ pages.
4. **Shrink-wrapped chart host** (rank 5): `w-full` on the card. `common/BarPlot.tsx:43` (seqset charts) has the same unsized-wrapper pattern but resizes correctly today (13 measured it). Adding `w-full min-w-0` to every react-chartjs-2 host is cheap insurance.
5. **Tooltips on touch** (rank 6): PR #6427, plus moving the strict tooltip off the checkbox label.

## Incidental findings (not mobile-specific)

| id | sev | where | evidence | status | source |
|---|---|---|---|---|---|
| X1 | low | Pathoplexus overlay `monorepo/website/src/pages/docs/{AGENTS,CLAUDE,GEMINI}.md` → https://pathoplexus.org/docs/AGENTS, /CLAUDE, /GEMINI | `curl`: 200, 692 bytes each, bare HTML without the site layout. Content: a 458-byte note on the `PP_` accession prefix | verified. Downgraded from 12's "med": the content is harmless, but Astro routes every `.md` under `src/pages`. Move them out of `src/pages` | 12 I1 |
| X2 | low | `website/src/pages/-testpage/index.mdx` → https://pathoplexus.org/-testpage | 200, 35 KB | verified; exclude from production builds | 12 I2 |
| X3 | low | `website/src/pages/seqsets/[seqSetId].[version].astro:~40-44, :~120` | `/seqsets/PP_SS_2.2` (nonexistent version) and `/seqsets/PP_SS_99.1` (nonexistent id) both return **HTTP 200**. The title claims "PP_SS_2.2" for the bad version (`getSeqSetByVersion` falls back to the latest). The body shows only a dismissible toast with raw JSON (`Error while fetching seqSet data: {"title":"Not Found",...}`) | verified (`seqset-missing.js`). Corrects 13's "no message shown": there is a toast, but it is raw JSON. Set `Astro.response.status = 404` and render a proper not-found page | 13 I3 |
| X4 | low | `components/SearchPage/SearchFullUI.tsx:259` | `onClose` toggles instead of closing | code-confirmed | 01 I1 |
| X5 | low | `components/SequenceDetailsPage/DataTableEntryValue.tsx:144-146` | HEAD fetch without `.catch`; missing Content-Length renders "NaN …" | code-confirmed | 04 I4-1 |
| X6 | low (a11y) | `components/Navigation/SandwichMenu.tsx:46` | Closed panel stays in tab order | code-confirmed | 05 I1 |
| X7 | low | `components/SearchPage/DownloadDialog/LinkOutMenu.tsx:71,143` | native `confirm()`/`alert()` | code-confirmed | 03 I1 |
| X8 | low (a11y) | `DownloadSubmittedDataButton.tsx:130`; `OrganismMetadataTable.tsx:312`; `SearchPage/Table.tsx:282-286` | hover-only hints; svg-only clear button | code-confirmed | 06 I4/I5, 01 |
| X9 | low | `components/SearchPage/Table.tsx:17,82` | Tooltip silently cut at 150 chars + ".."; no way to read a long author list from the table | code-confirmed | 11-I1 |
| X10 | low (content) | `/about/faq` (NIAID Flickr/NIH links 404/410), news posts (cphl.go.ug 503, pasteur-network 404; several 403s probably bot blocking) | 09 `broken-links.tsv` | unverified; check in a browser | 09 |
| X11 | low (3rd party) | `/contact` Zoho font 404 + CORS; `/about/mailing-list` `requestStorageAccess` errors; `/contact` 2 images with empty `src` | 09 `console.tsv`, 12 | unverified | 09, 12 I3 |
| X12 | low (data) | `/group/1` address fields are the literal "N/A"; trailing spaces in group 2080 data | backend `/groups/<id>` | unverified | 13 I1/I2 |
| X13 | nit | `MutationBadge.tsx:123-140` (`<Button>` in `<ul>`); `min-w-[1000px]` spacers (`FieldSelectorModal.tsx:111` etc.) | — | code-confirmed, harmless | 04, 01, 03 |
| X14 | — | `DateRangeField`/`MultiFieldSearchField` "don't render on hover" | — | **not reproduced** (render on hover) | 06 I3, dropped |
| X15 | low | LAPIS `.regex` repetition over 1000 → 400 | not a website bug | noted for the `pathoplexus-lapis` skill | 11-I2 |

## Next steps

### Coverage gaps remaining after round 2
- **main.loculus.org** was never crawled. Run `crawl.js` with `CRAWL_BASE=https://main.loculus.org`, about 30 min, in the background.
- **Seqsets with long names or descriptions, 30+ accessions or citations:** none exist publicly (PP_SS_1–6 are tiny). This needs test data, not a sweep.
- **Version diff page** (`VersionDiff/*`, which reuses `LinkWithMenuComponent`): not loaded. Fixing rank 3 covers it.
- **Download flows on a phone.** The user confirmed that full public downloads are in scope. Whether a phone browser actually saves the file, how the Download dialog behaves with active filters, and the restricted-use confirmation dialog have not been tested. This relates to #6407 (no body).
- **Search-drawer states not re-measured** with the correct metric: date popup, Add-search-fields and Advanced-options modals (02).
- **Logged-in pages** are out of scope for readers.

### Only real iOS/WebKit can settle
- Focus zoom (rank 2), including rsuite and combobox inputs.
- `100vh`/`h-screen` against Safari's toolbar: sandwich menu, drawer `h-4/5`, dialogs `max-h-[90vh]`, pinned bar `bottom: 3px`.
- The tooltip's first-tap behaviour, and sticky `:hover`.
- Whether Safari zooms out or pans for ranks 3–5 and 7.
- `screen.width` across orientation, which drives the iPad portrait/landscape split.
- Keyboard overlay: iOS overlays the keyboard rather than resizing the layout viewport.

A single real-iPhone or BrowserStack session covers all of these. Use the skill's `interactions.js` and `load-overflow.js` URL lists as the checklist.

### Thin mobile test layer (proposal, revised)
Answers open issue #4475. Readers only; no mirroring of the desktop suite.

**Where.** One Playwright project in `integration-tests/playwright.config.ts`:
```ts
{ name: 'chromium-mobile', use: { ...devices['Pixel 7'] }, testMatch: /\.mobile\.spec\.ts$/, dependencies: [readonlySetupName] }
```
Add `testIgnore` for these specs to the other projects. The `BROWSER=chromium` prefix filter picks it up in the existing CI job, with no new browser install.

**Two helpers.**
- `expectNoHorizontalOverflow(page)`: `documentElement.scrollWidth <= documentElement.clientWidth`. Not `innerWidth`, not scale.
- `expectReadableInputs(page)`: no visible text field under 16px.

**One spec, about 6 tests.** Each test waits for a specific element and asserts that it found it before asserting cleanliness, so a run that finds nothing fails instead of passing. This is the lesson from agent 10's fuzzer.
1. Landing: overflow.
2. Search page: overflow; open "Modify search query" → overflow + readable inputs.
3. **Search table tooltip, targeted sequence.** Wait for `td [data-tooltip-id]`. Set the scroller's `scrollLeft` to its maximum. Tap a trigger that is visible there, and close the popup tab the tap opens (row-tap behaviour). Assert the tooltip is visible. Set `scrollLeft` to 0, then assert no overflow. A generic tap-everything test does not catch this bug: agent 10's fuzzer missed it until given exactly this sequence. This test belongs in PR #8129 as its regression test.
4. Sequence page of a seeded entry: overflow; tap each `button[aria-haspopup]` → overflow. This only works if the seeded organism has a `linkMenuItems` field with a value; otherwise rely on Fix 2's lint rule.
5. `/<org>/submission/metadataformat` for the test organism: overflow (rank 4).
6. A group page of the seeded group: overflow (rank 5).

**Out of scope.** Tap targets, screenshots, large text, WebKit. The lint rule from Fix 2 is the static half.

**Previous sketches.** Agent 08's config wiring is right, but its assertion (`innerWidth`, `scale === 1`) is wrong. Agent 07's `ui-checks.js` is now in the skill as a manual audit tool, not CI. Agent 10's fuzzer stays an investigation artifact; the skill ships a targeted `interactions.js` instead.

## Reports
- Brief: [00-shared-brief.md](00-shared-brief.md); user rulings: [00-user-decisions.md](00-user-decisions.md); mistakes ledger: [00-agent-mistakes.md](00-agent-mistakes.md); known bug: [00-tooltip-scroll-zoom/](00-tooltip-scroll-zoom/)
- Round 1:
  - [01-search-table.md](01-search-table.md) ([incidental](01-search-table-incidental.md))
  - [02-search-form.md](02-search-form.md) ([incidental](02-search-form-incidental.md))
  - [03-dialogs.md](03-dialogs.md) ([incidental](03-dialogs-incidental.md))
  - [04-sequence-details.md](04-sequence-details.md) ([incidental](04-sequence-details-incidental.md))
  - [05-nav-and-pages.md](05-nav-and-pages.md) ([incidental](05-nav-and-pages-incidental.md))
  - [06-floating-ui-review.md](06-floating-ui-review.md) ([incidental](06-floating-ui-review-incidental.md))
  - [07-input-fonts-tap-targets.md](07-input-fonts-tap-targets.md)
  - [08-overflow-crawl-and-test-infra.md](08-overflow-crawl-and-test-infra.md)
- Round 2:
  - [09-site-crawl.md](09-site-crawl.md) ([incidental](09-site-crawl-incidental.md))
  - [10-tap-fuzzer.md](10-tap-fuzzer.md)
  - [11-extreme-records.md](11-extreme-records.md) ([incidental](11-extreme-records-incidental.md))
  - [12-docs-content.md](12-docs-content.md) ([incidental](12-docs-content-incidental.md))
  - [13-groups-and-charts.md](13-groups-and-charts.md) ([incidental](13-groups-and-charts-incidental.md))
  - [14-viewport-edge-cases.md](14-viewport-edge-cases.md)
- Skill: [00-skill-proposal.md](00-skill-proposal.md) (installed at `claude-config/skills/mobile-web-audit/`); verification scripts: [00-verification/](00-verification/)
