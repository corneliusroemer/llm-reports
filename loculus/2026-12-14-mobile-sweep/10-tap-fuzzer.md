# 10 tap fuzzer: interaction fuzzing for mobile overflow (round 2)

Scripts: `10-tap-fuzzer/fuzz.js` (config block at top). Modes: full candidate fuzz (`--device 390 --page <keys>`) and scroller tooltip probe (`--tip-only`). Logs in `10-tap-fuzzer/logs/`, per-page JSON in `10-tap-fuzzer/results/<device>/`. Diagnostics: `10-tap-fuzzer/logs/diag-tip.js`, `diag-plan.js`.

Method: fresh load per candidate; tap; measure; vertical swipe; horizontal scroller set/swipe; close attempt (Escape, then tap outside). A page is clean only when `documentElement.scrollWidth <= documentElement.clientWidth`. `visualViewport.scale` is corroboration only. Navigation is detected by path, not URL.

## Positive controls: both re-detected
- **Table-tip (known)**: `results/{390,360,412}/{zika,mpox,cchf}-search.tipprobe.json`. Scroll the table right, tap a visible `data-tooltip-id` cell, confirm `#table-tip` is visible, scroll back to 0. Page goes from clientW to 520-970px wide at scale 0.37-0.75. Example: zika 412, docW 970, scale 0.425. Same mechanism as `00-tooltip-scroll-zoom/repro.js`. The first sampled-candidate run missed it, for two reasons: it sampled the first candidates in DOM order (untapped or row taps that opened a new tab), and it only looked at scroll positions at max. Fixed by picking triggers at whichever scroll position shows them.
- **LinkWithMenu "▼" (known)**: `results/390/seq-*-linkmenu.json`, plus 360 and 412 re-runs. Tapping the ▼ widens the page: PP_0081VV4.3 docW 449 / 441 at 390; 381-401 at 360; 445-463 at 412. Mpox PP_000PTZV.3 and cchf PP_000SPJP.1 (cchf unverified) show the same.

## Findings (table)
| id | sev | page + URL | devices | symptom | measured evidence | root cause | suggested fix | issue |
|---|---|---|---|---|---|---|---|---|
| T1 | high | /zika/search, /mpox/search, /cchf/search results table | 360, 390, 412 | Tap a truncated cell, then scroll the table back: tooltip is left past the right edge and the page zooms out | 412: docW 412 with tooltip open, 970 after scroll-back, scale 0.425. 390: 520 / 820 / 970 (scale 0.40-0.75). 360: 520 / 820 / 970 | `SearchPage/Table.tsx:275` (`Tooltip id='table-tip'` inside `ScrollContainer`'s outer div, outside the `overflow-x-scroll` element) | Put the tooltip inside the scroller, or clamp it to the scroller's visible rect (per round 1) | known (#6837, #7850); re-detected |
| T2 | high | /seq/PP_0081VV4.3, /seq/PP_000PTZV.3, /seq/PP_000SPJP.1 (cchf unverified) | 360, 390, 412 | Tap "▼" link menu: page widens and zooms out, menu cut at right edge | 390: docW 449 / 441 (zika), 444 / 448 (mpox), 449 (cchf), scale 0.87-0.88. 360: 381-401. 412: 445-463 | `SequenceDetailsPage/LinkWithMenuComponent.tsx:41` (`MenuItems` `absolute left-0 w-48`) | Anchor to the value column, or flip right and cap width (`max-w-[min(12rem,calc(100vw-2rem))]`) | known (round 1 S4-1); re-detected |
| L1 | med (load-time, known) | /docs/how-to/upload-raw-reads | 390 | Page 476px wide before any tap; ZOOM flag on every candidate is load-time, not a tap effect | docW 476 vs clientW 390, scale 0.821 | `OrganismMetadataTable/OrganismMetadataTable.tsx:398` | Wrap in `overflow-x-auto` | known (round 1 F2) |
| L2 | med (load-time, known) | /group/2080 | 390 | Page 429px wide before any tap, scale 0.911 | docW 429 vs clientW 390 | `User/GroupPage.tsx:260` | Chart card `min-w-0 w-full`, `px-4 sm:px-10` | known (round 1 F1) |
| M1 | med, to verify | mpox search results, horizontal swipe on table | 390 | Swipe then scroll-left step: docW 967 vs clientW 390, scale 0.403 (same T1 mechanism reached via `hSteps`) | `results/390/mpox-search.json` (span "Institute of Epidemiolo…", step h:1:left0) | `Table.tsx:275` | as T1 | known, covered by T1 |

## Probable false positives (not reported as bugs; verify before filing)
- `/docs/concepts/metadataformat` (button, popup at 32..358 horizontally inside 390). Flagged POPUP-OFFSCREEN because the popup is taller than the viewport (bottom 1387 vs 664), not because it is cut off sideways. The rule `fullyInViewport` is too strict for tall popups.
- Search "Modify search query" panel: date-range `dialog` (0..390) and listbox (24..366) flagged the same way. Same cause.
- "Go to page N" buttons and column sorts classed as NAVIGATED: these are pagination and sort URL changes. Path-compare applies only to runs from the later relaunch; treat NAVIGATED on search pages as noise until checked.

## Checked, no problem
- Landing page `/` at 390: no candidate flagged (`results/390/landing.json`, 3 candidates, only 0 tapped by the sampler).
- `/seq/PP_0080F27.1` (no link menu): no zoom on any tap (`seq-zika-plain.json`).

## Couldn't check / limits
- Scroller probe found 0 triggers on zika/mpox/cchf at 360 and 390 in the first run. Cause was timing (table renders after the DOM read) and sampling (the probe picked only max-scroll triggers). Both fixed; zika and mpox at 360 and 390 now FLAG (3/3). cchf 390 and 412 also run.
- Many candidates are UNTAPPED because they are offscreen or covered by an open popup or the pinned bar (e.g. "Metadata Filters" summary covers table rows at 390). Sampling, not a real finding.
- cchf-search-open and mpox-search-open finished after handback. Their only FLAGs are the POPUP-OFFSCREEN date-dialog and listbox family (see probable false positives). No ZOOM flags on either page.
- No real iOS WebKit; 390 is an iPhone 13 Chromium approximation.
- No code trace was done for the false-positive families.

## Related issues
- T1 and T2 are the known issues above (#6837, #7850; round 1 S4-1). No new issue filed.
