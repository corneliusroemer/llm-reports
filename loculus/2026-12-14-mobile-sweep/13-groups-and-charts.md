Driven by: `13-groups-and-charts/measure.js` (per-page load, scroll, tap, rotate at 360/390/412px), `13-groups-and-charts/probe-group.js` (culprit scan and chart-card width at 360–1280px), `13-groups-and-charts/fix-hypothesis.js` (in-browser test of a CSS fix). Raw data: `13-groups-and-charts/data/grp{A,B,C}.jsonl`, `data/probe-group-2080*.txt`, `data/fix-hypothesis-2080.txt`. Group list: `13-groups-and-charts/agg-*.json` (LAPIS), `bg-*.json` (backend).

# 13: group pages and charts (round 2)


Read-only throughout. No login, no writes.

## Summary

- **Every group page tested overflows at 360, 390 and 412px.** The cause is the cumulative-submissions chart card, not the group table. Scroll width is 428–429px on all 13 groups tested, at every width.
- **The chart never grows.** Its card and canvas are 380px and 300px at 360px, and still 382px and 302px at 740px landscape and at 1280px desktop. Rotation does not change it. The chart keeps a width set by Chart.js's default canvas size and never re-renders to the viewport.
- **Root cause is a shrink-to-fit deadlock.** The card has `mx-auto` inside a `flex flex-col` parent, so it sizes to its content. Its content is the canvas, and the canvas takes the card's width, so neither moves from the 300px default.
- **Fix confirmed in the browser.** Setting `width: 100%` on the card removes the overflow at 360, 412, 740 and 1280px. The chart then fills the card. The fix is one class (plus a note below about the `px-10` padding).
- **Only group pages and the seqset statistics use charts.** Organism landing pages and search pages have no charts. The seqset statistics charts could not be reached because no public seqset exists (see Couldn't check).

## Findings

| id | sev | page + URL | device(s) | symptom | measured evidence | root cause | suggested fix | issue |
|---|---|---|---|---|---|---|---|---|
| G1 | high | every group page with the chart, e.g. https://pathoplexus.org/group/2080 | 360, 390, 412 (Chromium, Pixel 7 / iPhone 13 emulation) | Chart card is wider than the screen. Document scrolls sideways and the phone zooms out on load. | Probe at 360px: `clientWidth` 360, `scrollWidth` 428, card rect 48→428 (380px), culprit is the card `div.max-w-2xl.mx-auto.px-10`. Load-time `visualViewport.scale` 0.84 (360), 0.91 (390), 0.96 (412); supporting only. Same numbers on all 13 groups. | Prod (900ef1d): `website/src/components/User/GroupPage.tsx:256` (main d4bc9d1: line 260). Chart host `website/src/components/User/CumulativeSubmissionsChart.tsx:129` (`<div className='h-64'>`, no width). Card is a flex-column child with `mx-auto` and no `w-full`, so it shrink-wraps. | Add `w-full` to the card (GroupPage.tsx:256 in prod, :260 in main). Also `max-w-full` or `w-full` on the chart host (CumulativeSubmissionsChart.tsx:129). Optionally `px-4 sm:px-10`: at 360px `px-10` leaves the chart 184px wide. | new (no existing issue found) |
| G2 | med | same | all widths incl. landscape and desktop | Chart never resizes to the viewport. | Card and canvas: 380/300px at 360; 382/302px at 740 landscape, 900 and 1280 (probe). After 740→360 rotation, canvas is 302px. | Same as G1: the feedback loop means Chart.js's responsive resize has no parent width to follow. | Same fix as G1. Verified: with `width:100%` the canvas was 184px at 360, 236px at 412, 564px at 740, 592px at 1280 (`data/fix-hypothesis-2080.txt`), and rotation re-renders (Chart.js responsive). | new |
| G3 | low | same | all | Tap on the chart: Chart.js tooltip is drawn inside the canvas. Doc width unchanged after tapping mid-plot and the right edge (428 before and after on 2080). | `tapRightEdge.docScrollW` equals load width on every group. Visual tooltip position not inspected by eye (screenshots saved in `13-groups-and-charts/shots/grp*-tap-*.png`). | n/a | none needed for overflow; if G1 is fixed, recheck tooltip at the right edge. | new (not a bug yet) |

Group-table cards on the same page (`GroupPage.tsx:206` and `:237` in main, `:202` / `:233` in prod) do not overflow. Their content is a `w-full` table. At 360px the first card is 264px wide, inside the screen.

## Group IDs tested

All on https://pathoplexus.org/group/<id>, 360/390/412px, load + scroll + tap + rotate.

| groupId | groupName (abbrev) | sequences (all organisms) | why chosen |
|---|---|---|---|
| 2080 | IEDCR_Virology | 308 (5 organisms) | Round-1 known case |
| 1 | Automated Ingest from INSDC/NCBI Virus by Loculus | 340,072 | largest; institution = group name |
| 539 | whoflu | 4,641 | institution + street address, no line2 |
| 2410 | Molecular Epidemiology Laboratory of Infectious Diseases, University of São Paulo (USP) | 1,612 | long name, long line2 with accents |
| 540 | Respiratory Virus Unit, Hospital Universitari Vall d'Hebron, Barcelona, Spain | 4,002 | long name, apostrophe, typographic quote in address |
| 2872 | Hangzhou Center for Disease Control and Prevention Virology Laboratory | 242 | long institution (`Hangzhou Health Supervision Institution`) |
| 2311 | Virology,icddr,b | 36 | line1 is a long single address string |
| 1420 | Measles WGS clinical samples_NICD CVI | 39 | long name with underscore |
| 1453 | DengSeq | 2,368 (2 organisms) | short name, Brazilian accents in address |
| 3136 | National Reference Centre for Emerging Viral Infections (CRIVE) | 1 | single sequence |
| 2 | Computational Evolution Group, ETH Zurich | 6 | small group; address city "Basel" under Zurich |
| 2014 | BDBV_2026 | 20 (1 organism) | single-organism group |
| 2971 | Leiden University Medical Center (LUCID) | 10 (2 organisms) | multi-organism, small |

Not tested: a group with zero sequences (none found in the LAPIS list; no backend-only ID sweep was run). Groups with an email shown: email is hidden when logged out (`GroupPage.tsx:216` only renders with an access token), so no contact email was visible.

## Checked, no problem

- Groups 2080, 1, 539, 2410, 540, 2872, 2311, 1420, 1453, 3136, 2, 2014, 2971 (13 groups, 3 widths each) : the chart-card overflow above is the only one. No overflow from the institution/address table (it wraps; `noWrapLabel` only on the label cell).
- Tap on the chart: no change to document width (G3).
- Orientation: at 740×360 landscape the document fits (scrollWidth 740 = width) on all tested groups; canvas stays 302px. Rotating back to portrait re-creates the overflow (scrollWidth 430–431 at 360/390/412), so the overflow is back on every return to portrait (G2).
- Console: zero console errors or warnings on any group load (`consoleErrs` empty in all 42 runs).
- Group page HTTP status: 200 for all groups tested.
- Organism landing pages, search pages, sequence pages: no `<canvas>`, chart library, or SVG chart in `website/src` apart from the two components below (grep). Nothing to test there.

## Couldn't check

- **Seqset statistics charts** (`BarPlot` in `website/src/components/common/BarPlot.tsx`, used by `SeqSetCitations/SeqSetPlots.tsx`, mounted in `SeqSetItem.tsx` on `/seqsets/<id>.<version>`). Pathoplexus has `enableSeqSets` on. Seqset listing (`/seqsets`) needs login (`/get-seqsets-of-user` 401). Probed `/get-seqset?seqSetId=1..5` and found no public seqset (404 "does not exist"). Without a public seqset ID the bar charts cannot be loaded. The BarPlot wrapper has no fixed width; I expect the same shrink-wrap risk but have not measured it.
- **Login-only group controls.** The group-name dropdown (`GroupPage.tsx:140`, `hidden sm:flex` so not shown below 640px anyway) and the Edit/Leave buttons appear only for members. Not tested: no account.
- **Chart with real data at 360px after the fix.** Only the browser-injected style was tested, not a deployed change.
- **iPhone / WebKit.** Not installed. iPhone 13 device descriptor run on Chromium.
- **main.loculus.org group pages.** Not checked (the coordinator's 900ef1d prod markup matches main apart from line numbers).

## Chart inventory (website/src)

| component | library | where used | reachable publicly | status |
|---|---|---|---|---|
| `components/User/CumulativeSubmissionsChart.tsx` | chart.js + react-chartjs-2 (Line) | `components/User/GroupPage.tsx:262` | yes (`/group/<id>`) | G1–G3 |
| `components/common/BarPlot.tsx` | chart.js + react-chartjs-2 (Bar) | `SeqSetCitations/SeqSetPlots.tsx` → `SeqSetItem.tsx:189–200` | `/seqsets/<id>.<v>` only, no public seqset found | couldn't check |
| `components/AdminDashboard/*` | none found | admin | no | out of scope |

Grep hits that are not charts: `components/common/BaseDialog.tsx`, `components/Edit/InputField.tsx` (SVG icons only).

## Does the GroupPage fix generalise?

Partly. Both chart users (CumulativeSubmissionsChart and BarPlot) share a `chart.js` + `react-chartjs-2` pattern, but there is no shared chart-container wrapper. The shrink-to-fit risk applies anywhere a Chart.js canvas sits in an `mx-auto` card inside a flex column. The durable fix is a rule for the chart host, not the page: `w-full min-w-0` on the wrapper of every `react-chartjs-2` component. The BarPlot wrapper (`BarPlot.tsx:43` `<div>`) lacks it too. Recommend a single fix for both plus a 360px overflow test on `/group/2080` (a deterministic group with the chart).

## Measurement notes (for the reader)

- In Playwright `isMobile` emulation, `window.innerWidth` grows to the content width when a page overflows, so `innerWidth` hides overflow. Compare `documentElement.scrollWidth` against `clientWidth` (or the nominal device width). The first pass of `measure.js` used `innerW` in its overflow count; the per-group `docScrollW` values (428/429) are still valid because the nominal width is 360/390/412.
- `visualViewport.scale` is corroboration only (see the coordinator note). It drops below 1 here (0.84 at 360) because the page is wider than the screen; it does not by itself prove overflow.

## Seqset pages

Driven by: `13-groups-and-charts/seqset-measure.js` (load, tap Toggle size / DOI link / Cited-in, measure after each, scroll, landscape and back, at 360/390/412), and `13-groups-and-charts/seqset-chart-tap.js` (tap a bar, rotate). Raw data: `13-groups-and-charts/data/seqset-{A,B,C}.jsonl`, `data/seqset-chart-tap-1.2.txt`. Screenshot: `13-groups-and-charts/shots/seqset-*-w360.png`.

### Coverage

Enumerated `https://pathoplexus.org/seqsets/PP_SS_<n>` for n = 1..30: 1–6 resolve (302 to latest version), 7–30 are 404 (so the stop-after-10-consecutive rule was met at 7–16). Backend `get-seqset` gives the versions. Seven real pages were measured at 360/390/412, plus landscape (740×360) and back:

| page | versions | records | DOI | description |
|---|---|---|---|---|
| PP_SS_1.1 / PP_SS_1.2 | 1, 2 | 4 | v1 has a DOI, v2 none | v1 "", v2 "Hi SeqSets!" |
| PP_SS_2.1 | 1 | 2 | yes | empty |
| PP_SS_3.1 | 1 | 2 | yes | empty |
| PP_SS_4.1 | 1 | 1 | yes | empty |
| PP_SS_5.1 | 1 | 4 | yes | 30 characters |
| PP_SS_6.1 | 1 | 1 | none | 4 characters |

The longest name is 21 characters ("The very first SeqSet"), the longest description 30. No seqset has a long name, a long description, or more than 4 accessions. Those cases are not covered (see Couldn't check).

### Findings

No new overflow or zoom-out on any seqset page. Every load at every width, after every tap, after scroll, and in landscape and back, has `scrollWidth == clientWidth` (metric: `documentElement`, not innerWidth). Culprit scan clean. Screenshot at 360px attached.

Chart behaviour (the question from the brief): the seqset **BarPlot charts do resize**, unlike the group chart (G2).

| measure | 360 | 390 | 412 | landscape 740 | back to portrait |
|---|---|---|---|---|---|
| bar canvas CSS width | 296 | 326 | 348 | 326 (two columns) | 296 / 348 |

Tapping the centre of a bar (`seqset-chart-tap.js`) leaves the page width unchanged at 360 and 412. Chart.js tooltips are drawn inside the canvas.

Sections were measured to 360px with the DOI and Cited-in as taps:
- "Toggle size" button (`SeqSetItem.tsx`, grid switch): tap, no overflow.
- The DOI row, which is an unbroken `https://doi.org/10.62599/PP_SS_1.1` string in a `w-[120px]` label plus `w-2/3 lg:w-1/2` value (`SeqSetItem.tsx:42–44`, prod same lines): **no overflow at 360**. A long unbroken string in that layout does not widen the page, because the DOI text is short enough for the 2/3 column.
- The CrossRef link (`SeqSetItem.tsx:100–107`): opens in a new tab (popup handled), no change to the page width.

Accession table (`SeqSetRecordsTableWithMetadata.tsx`, `table-fixed w-full`, cells `truncate max-w-0` at line ~119): table width equals its parent width at every width (296/326/348). Cells truncate rather than widen. A row tap calls `window.location.href = /seq/<accession>` (line ~170), so it navigates; not tapped, to keep the run read-only.

### Checked, no problem

- Load, scroll, and landscape overflow on PP_SS_1.1, 1.2, 2.1, 3.1, 4.1, 5.1, 6.1 at 360, 390, 412.
- Bar charts resize on rotation and tap (see table).
- DOI row with long unbroken DOI string at 360.
- Toggle size and CrossRef link taps.
- Browser console: no page errors on any seqset load.

### Couldn't check

- **Long names, long descriptions, many accessions (30+).** No such seqset exists publicly. PP_SS_1–6 are the only ones (7–30 are 404). The overflow case for long text is untested.
- **Citation list and modal.** The "Cited in" selector matched the DOI link, not the citation list. None of the seven pages shows citations in the output, so the `CitationList` modal (`SeqSetItem.tsx:160`) is untested on a phone.
- **Pagination.** Pagination shows only above 4 records (`sequencesPerPage`); no seqset has enough to show it.
- **Logged-in actions** (DOI creation, edit): need login, not attempted.
- **Chromium, not WebKit.** iPhone profile is Chromium.

### Production vs main

- `SeqSetItem.tsx`: prod (900ef1d) and main (d4bc9d1) differ only in DOI-creation hooks (`useBackendMutation` vs `seqSetCitationClientHooks`). Render code measured here (`renderDOI` at prod line 97, grid at 146, DOI row at 157) is identical in both.
- `[seqSetId].[version].astro`: differs only in the data-fetch client (`serverBackendApi` vs `SeqSetCitationClient`).
- `SeqSetRecordsTableWithMetadata.tsx`: differs in logging only; table markup identical.
- `SeqSetPlots.tsx`, `BarPlot.tsx`, `Pagination.tsx`: no diff.

So the measurements on pathoplexus.org apply to main's markup too.

### Incidental (not mobile)

See `13-groups-and-charts-incidental.md` I3: a non-existent version URL (for example `/seqsets/PP_SS_2.2`) returns 200 with empty content, because the page falls back to the latest version (`[seqSetId].[version].astro:44`) and the record fetch then 404s with no visible message.
