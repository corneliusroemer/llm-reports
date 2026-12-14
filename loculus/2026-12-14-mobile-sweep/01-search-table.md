# 01 Search results table and surroundings (mobile)

Scripts driving this (all in `01-search-table/`): `probe.js` (overflow, pinned bar, tap sizes), `interact.js` (checkbox, sort, row tap), `modal.js` and `modal2.js` and `modal-labels.js` (Customize columns), `pinned.js` (pinned bar across orientation), `tools.js` (Tools menu), `thumb.js` (touch drag on scrollbar thumb, CDP touch events), `thumb-mouse.js` (desktop control). Screenshots in `01-search-table/shots/`.

Sites: pathoplexus.org `/zika/search`, `/mpox/search`, `/cchf/search`. Devices: Pixel 7 emulation (412x839), 360x740 Android-style (Chromium), iPhone 13 emulation (390x664, Chromium only, no WebKit). Read-only: no login, no writes.

## Findings

| id | sev | page + URL | device(s) | symptom | measured evidence | root cause | suggested fix | issue |
|---|---|---|---|---|---|---|---|---|
| S1-thumb | med | /zika/search (and mpox, cchf) | Pixel 7 and 360px (touch) | The pinned custom scrollbar thumb cannot be dragged with a finger. The sideways swipe on the table body does work, so the table is still scrollable. The thumb looks interactive but does nothing on touch. | CDP touch drag on thumb: scrollLeft 0 to 0. Same drag with a mouse on desktop: scrollLeft 0 to 249 (control, so the test is valid). Touch swipe on table body: scrollLeft 0 to 135. | `ScrollContainer.tsx:74` (`onMouseDownHandle`) bound to `onMouseDown` at `:117`; drag uses `window` `mousemove`/`mouseup` (`:101-104`). Touch produces no mouse events during a drag. | Use pointer events (`onPointerDown` + `setPointerCapture`, `pointermove`/`pointerup`), or add touch handlers that feed the same drag code. | new |
| S2-rowtap | med | /zika/search row tap | Pixel 7 (screen.width 412) | Tapping any row on a phone opens the sequence detail page in a new tab (`window.open`) and the search page stays put. The preview panel only exists for screens wider than 1024px. | Playwright `popup` event fired with `https://pathoplexus.org/seq/PP_007FMWH.1`; URL of the search page unchanged. The accession link also calls `preventDefault` (`Table.tsx:373`), so a normal tap never navigates in the same tab. | `Table.tsx:238-245` (`handleRowClick`): the mobile branch calls `window.open` with no same-tab option. | Decide the intended phone behaviour. If same-tab navigation is wanted, use `window.location.href` on touch devices. If a new tab is intended, say so in the UI. | new |
| S3-targets | low | /zika/search toolbar, header, table, Tools menu, Customize columns | 360, 412 | Several controls are under 44px. Pagination buttons are 32x32 with 3px margins. Tools menu items are about 36px tall. Customize-columns checkboxes are 16x16 and their labels 20px tall. "Select all"/"Select none" are 20px tall. The header "clear selection" X is a bare 12x12 svg with an `onClick` and no button role, so it cannot be reached by keyboard. | Measured with `probe.js` and `modal-labels.js`: pager buttons 32x32 (34x32 for the prev chevron); Clear X 12x12; checkbox input 16x16; checkbox td 32x37. | Pagination: `common/Pagination.tsx:48` (`h-8 min-w-8`). Tools items: `SearchPage/DownloadDialog/LinkOutMenu.tsx:194` (`py-2 text-sm`). Clear X: `SearchPage/Table.tsx:282-286`. Modal labels and checkboxes: `common/FieldSelectorModal.tsx:176-190`. | Raise pager buttons to `h-11 min-w-11` on small screens. Give the clear-selection control a `<button>` with a 44px hit area. Add `py-3` to label rows in the column modal. | new |
| S4-pinned-overlap | low | /zika/search, scrolled so the table is partly visible | 412x839 | When the table is partly visible, the pinned bar (fixed, `z-10`, pointer-events on) sits over the bottom of the last visible row. Taps on that strip hit the bar and not the row. | At 412x839, row rect top 792 to bottom 829; bar rect top 826 to bottom 836 (about 3-4px overlap, and the bar's 10px band plus a 3px white ring). `elementFromPoint` at bar centre returns the bar. | `ScrollContainer.tsx:166-176` (`position: fixed; bottom: 3px; zIndex: 10`). | Add `pointer-events-none` to the wrapper and `pointer-events-auto` to the handle, or accept the overlap. Low priority. | new |

Severity note: no finding here is a horizontal page overflow or a zoom-out, so none of these is in the main bug class.

## Checked, no problem

- **Page horizontal overflow (main bug class).** On zika, mpox and cchf, `documentElement.scrollWidth` equals `innerWidth` (360, 390 and 412) at load, after scrolling to the bottom of the table, and with Tools or Customize columns open. The wide table (last-row rect right edge 1340 to 1538px, cchf widest) stays inside the `overflow-x-scroll` element, so the page does not widen. `visualViewport.scale` stayed 1.
- **Pinned scrollbar geometry.** Through portrait 412x839, landscape 740x360 and back, the bar's left and right edges follow the scroller (bar 21 to 391 against scroller 16 to 396 at 412px). `elementFromPoint` at the bar centre returns the bar. No misalignment after resize. Pinch-zoom was not tested (see below).
- **Pinned bar un-pins at the bottom.** When the bottom of the table is visible, the bar is not shown and no content is covered (probe at page bottom).
- **Header sort tap.** Tapping the Clade header sorts the table and the URL updates to `orderBy=clade&order=ascending`. Header cells are 49px tall.
- **Checkbox tap.** Tapping the first checkbox cell selects the row and shows "Clear selection" in the toolbar.
- **Row checkbox cell** does not also open the row (its `onClick` stops propagation).
- **Pagination on mpox at 360px** wraps onto two lines (64px tall) and stays inside the width (16 to 344px).
- **Customize columns modal** at 360 and 412: the panel fits (0 to 360, 16 to 396). The X close button (312 to 336px at 360) and the bottom Close button are inside the viewport, and tapping Close dismisses the dialog. The `min-w-[1000px]` spacer at `common/FieldSelectorModal.tsx:111` is 1000px wide but sits inside an `overflow-hidden` panel, so nothing is visible. It is dead width, not a bug.
- **Tools menu** at 360px: opens at x 8 to 264, inside the viewport, and Escape closes it.
- **Results count line** ("Search returned 3,089 sequences") wraps cleanly.
- **Hover-only affordances.** Nothing functional is hover-only in this area. Row and header hover colours are cosmetic. The table-truncation tooltip is the known bug and is excluded here.

## Couldn't check

- **Real WebKit / iOS Safari.** WebKit is not installed, so iPhone 13 was run on Chromium only. Not checked: `bottom: 3px` of the pinned bar against the iOS dynamic toolbar, and `100vh` in the modals (`ModalBox`/`BaseDialog` use `max-h-[90vh]`; `FieldSelectorModal` uses `max-h-[60vh]`).
- **Pinch-zoom.** Emulation cannot pinch-zoom here. Only resize and orientation were tested, so the zoom-related alignment of the fixed track is unverified.
- **Sequence preview modal (`SeqPreviewModal.tsx`).** Only reachable on screens wider than 1024px, so not opened on a phone (by design of `Table.tsx:238`).
- **Touch behaviour of the custom tooltips in the column modal** (`FieldSelectorModal.tsx` `CustomTooltip` on disabled fields). Existing issue #6427 covers this (open), so not re-tested.
- **Sticky hover highlight after tap** on rows (`hover:bg-primary-100`). Not checked on a real device.
- **Download dialog** and the "Download all entries" button: left to the downloads area.

## Related issues (searched, `gh api search/issues`)

- #3387 (closed): "Use native scrollbar for horizontal scrolling on search table". The custom bar came from this area. Touch dragging was not mentioned.
- #3457 (closed), #1826 (closed): scrollbar/affordance history for the table.
- #6837 (closed), #6427 (open): tooltip issues, already covered by the brief.
- No existing issue found for: touch-dragging the thumb, phone row tap opening a new tab, or tap-target sizes in the search toolbar/table.

