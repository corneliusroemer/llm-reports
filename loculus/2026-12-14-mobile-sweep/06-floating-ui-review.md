# 06 Floating UI static review (tooltips, menus, dropdowns, popovers)

Scripts that drove the measurements (workdir `06-floating-ui-review/`):
`repro-insdc.js` (main finding), `repro-details.js`, `repro-tooltips.js`, `repro-preview-download.js`, `probe*.js`. Source: `/home/user/loculus/website/src` at main d4bc9d1. Date of run: 2026-12-14 (UTC).

## Key findings

| id | severity | page + URL | device(s) | symptom | measured evidence | root cause | suggested fix | existing issue | 
|---|---|---|---|---|---|---|---|---|
| F1 | med-high | sequence details, https://pathoplexus.org/seq/PP_0081VV4.3 (INSDC accession "View in NCBI/ENA/DDBJ" menu) | Pixel 7 (412), iPhone 13 (390, Chromium approximation), 360x740 | Tapping the link-with-menu button opens a panel that extends past the right edge; the document widens and the phone zooms out. Closing the menu restores it. | Pixel 7: menu rect l=257 r=449 (w 192), docScrollW 412 -> 449, visualViewport.scale 1 -> 0.918. iPhone 13: menu l=257 r=449, docScrollW 390 -> 449, scale -> 0.869. 360: menu l=202 r=394, docScrollW 360 -> 394, scale -> 0.914. After Escape: back to innerWidth, scale 1. | `website/src/components/SequenceDetailsPage/LinkWithMenuComponent.tsx:41` `MenuItems` is `absolute left-0 w-48` with no `anchor` prop, inside a relative Menu wrapper (line 37). Its left edge is the value column (~x 200-260 on phones), so 192px overflows any phone narrower than about 450px. The panel is not inside a scroller, so it widens the document. Same mechanism as the known table-tip bug. | Use Headless UI's `anchor` prop, as already done in `OrganismNavigation.tsx:68` and `DownloadDialog/LinkOutMenu.tsx:225`. PR #7036 applied exactly this fix to LinkOutMenu, so this one was missed. Keep `anchor={{ to: 'bottom start', gap: 4, padding: 8 }}` and drop `absolute left-0 mt-2`. Also add `max-w-[calc(100vw-2rem)]`. | new (#7036 is the precedent for the same fix in another component) |
| F2 | low | sequence details, same URL, "Download" dropdown (SequenceDownloadMenu) | 412, 390, 360 | none observed | Panel rects stay inside the viewport: 412 -> r 388; 390 -> r 366; 360 -> r 336. Visible or hidden, doc width unchanged. | `SequenceDownloadMenu.tsx:37` is `-left-44 sm:-left-24 w-52` with a fixed offset. It is hover/focus-within only, so on touch it opens by tapping the focusable span (tabIndex 0). | Checked, no problem at these widths. Fixed-px offset is fragile at 320px. Not verified. | - |
| F3 | low | search result preview modal, download dropdown | see Couldn't check | - | See status below | `common/DropdownMenu.tsx` uses CSS anchor positioning with an absolute fallback. Chromium takes the fixed/anchor path, so the fallback is not exercised by these devices. | - | - |

Status of F3: `repro-preview-download.js` did not open the preview modal (see Status note), so F3 is under "Couldn't check".

## Full inventory

Strategy column: default for react-tooltip 6.0.13 is `positionStrategy='absolute'`, `openOnClick=false`, opens on mouseenter and focus, closes on mouseleave and blur, no scroll close (verified in the npm tarball, `dist/react-tooltip.mjs` around lines 755-830). Absolute tooltips are rendered inline in the DOM, so their offsetParent is the nearest positioned ancestor.

Class column: M = same mechanism as the table-tip bug (absolute, can widen the document); H = hover-only, unreachable on touch; OK = fine.

| # | file:line | component | rendered in | strategy | width cap | opens | class | notes |
|---|---|---|---|---|---|---|---|---|
| 1 | `components/SearchPage/Table.tsx:275` | table-tip Tooltip (shared by Table.tsx:96, 118, 39) | inside ScrollContainer content, offsetParent = `div.relative` outside the scroller | absolute (default) | `max-w-[min(36rem,calc(100vw-2rem))]` | tap/hover | M | Known bug, #7850 capped width only. Not re-reported. |
| 2 | `components/Submission/FileUpload/ColumnMappingModal.tsx:97` | columnMapping Tooltip | sibling of button in submission form (logged in) | absolute (default) | none | mouseenter, click closes on scroll/outside | M (possible) | Logged-in page. Text is long with `<br/>`, no cap, no nowrap. Not measured. |
| 3 | `components/common/HoverTooltip.tsx:28-35` | HoverTooltip (wraps 4 callers below) | inline span | fixed | `max-w-sm whitespace-pre-line break-words` | hover/focus | OK | Fixed, does not widen doc. |
| 4 | `components/SearchPage/DownloadDialog/DownloadButton.tsx:130` | HoverTooltip `alwaysOpen` | inline | fixed | max-w-sm | always open | OK | Not measured; needs a state with a message. Always visible on touch (not hover-only). |
| 5 | `components/Submission/FileUpload/FileUploadComponent.tsx:184,199` | HoverTooltip "Revert" / "Download sequence" | logged-in | fixed | max-w-sm | hover | H (touch) | Logged-in. |
| 6 | `components/Edit/InputField.tsx:107`, `components/Edit/DataRow.tsx:102,107` | HoverTooltip (revert, errors, warnings) | logged-in edit page | fixed | max-w-sm | hover | H (touch) | Logged-in. Error/warning text is only reachable by hover on touch. |
| 7 | `utils/CustomTooltip.tsx:6-11` | CustomTooltip wrapper (used by 14 sites below) | inline | fixed, place right default | `max-w-sm whitespace-pre-wrap break-words` | mouseenter/focus | OK (fixed) / H (touch, see #8) | `openOnClick` not set, so not tappable. This is what PR #6427 addresses. |
| 8 | `components/SearchPage/fields/MultiFieldSearchField.tsx:37-41` | info icon, CustomTooltip id tooltipId | search form (public) | fixed | max-w-sm | hover | H (touch) | Probe: anchor ':r1R6lr:' did not open on tap or on mouse hover. Unresolved, see Couldn't check. |
| 9 | `components/SearchPage/fields/DateRangeField.tsx:102,116` | strict-mode CustomTooltip on label | search form (public) | fixed | `w-52` content | mouseenter/focus | H (touch) | Probe: did not open on hover either. Unresolved. |
| 10 | `components/Submission/InputFieldTooltip.tsx:25` used at `ColumnMappingModal.tsx:210`, `Edit/DataRow.tsx:49` | InputFieldTooltip | logged-in | fixed (default prop) | `max-w-80 whitespace-normal` | hover/focus, delay 200 | OK / H | Logged-in. |
| 11 | `components/ReviewPage/ReviewCard.tsx:230-565` (8 CustomTooltips + 1 truncation tooltip) | CustomTooltip | curator review page (logged in) | fixed | max-w-sm | hover | H (touch) | Logged-in, not public. |
| 12 | `components/common/FieldSelectorModal.tsx:194` | CustomTooltip | modal | fixed | max-w-sm | hover | H (touch) | Logged-in / submission. |
| 13 | `components/SequenceDetailsPage/LinkWithMenuComponent.tsx:37-61` | Headless Menu, `absolute left-0 w-48`, no anchor | sequence details page (public), also VersionDiff `DiffFieldValue.tsx:76` | absolute | w-48 (192px) | tap | M | **F1, measured overflow.** |
| 14 | `components/SearchPage/DownloadDialog/LinkOutMenu.tsx:224-249` | Headless Menu with `anchor` | search download dialog | fixed (anchor) | w-64 | tap | OK | Fixed in #7036. |
| 15 | `components/Navigation/OrganismNavigation.tsx:65-118` | Headless Menu with `anchor` | header / desktop nav | fixed (anchor) | w-56 | tap | OK | Anchored. |
| 16 | `components/ReviewPage/ReviewPage.tsx:248-301` | Headless Menu, `absolute origin-top-right` no width, no anchor | curator review page | absolute | none (content-sized) | tap | M (logged in) | Right-aligned by origin only; not in any scroller. Logged-in page, not measured. |
| 17 | `components/Submission/FileUpload/ColumnMappingModal.tsx:218-258` | Headless Listbox with `anchor='top'` | modal | fixed (anchor) | none | tap | OK | Anchored. |
| 18 | `components/SearchPage/fields/SingleChoiceAutoCompleteField.tsx:129`, `MultiChoiceAutoCompleteField.tsx:174`, `MutationField.tsx:124`, `Edit/InputField.tsx:47` | Headless ComboboxOptions, `absolute w-full`, no anchor | search form / edit | absolute | width = parent | typing/focus | OK | Width matches the input wrapper, so the panel stays inside. Option text wraps. |
| 19 | `components/common/DropdownMenu.tsx:1-60` | CSS group-hover/focus-within panel, anchor positioning with absolute fallback | SequenceEntryHistoryMenu (desktop only, `hidden sm:`), SeqPreviewModal download (`align='end'`, `w-52 -mr-4`), SubmissionGroupSelector, GroupPage | fixed (anchor-supported browsers) / absolute fallback | w-52 / w-80 | focus-within/hover | OK on Chromium | Fallback path not exercised. F3 pending. |
| 20 | `components/SequenceDetailsPage/SequenceDownloadMenu.tsx:37` | CSS group-hover/focus-within ul, `-left-44 sm:-left-24 w-52` | sequence details page | absolute | w-52 | focus (tabIndex span) / hover | OK (measured) | F2. |
| 21 | `components/SearchPage/DownloadDialog/DownloadSubmittedDataButton.tsx:130` | `invisible group-hover:visible absolute ... whitespace-nowrap` tooltip "Limited to 500 entries..." | submitted-data download (logged in) | absolute, centered over 18rem button | none (nowrap) | hover only | H + M (unverified) | Static estimate: text about 330-360px wide centered on a 288px button; right edge overflows at roughly 320-360 viewports. Not reproduced (needs more than 500 entries). |
| 22 | `components/Navigation/SandwichMenu.tsx:46` | off-canvas drawer, `fixed right-0 w-64 h-screen translate-x-full` | every page header | fixed | w-64 | tap | OK | Measured: closed drawer does not widen docScrollW (control). |
| 23 | `components/SearchPage/ScrollContainer.tsx:151-181` pinned scrollbar | fixed bar | search table | fixed | none | n/a | OK | Not a popover. |
| 24 | `components/common/BaseDialog.tsx:25` (Headless Dialog), `SearchPage/SeqPreviewModal.tsx:166`, `DisplaySearchDocs.tsx:21` | dialogs | fixed overlays | fixed | - | - | OK (not measured) | Not measured. |
| 25 | `components/OrganismMetadataTable/OrganismMetadataTable.tsx:312` | `opacity-0 group-hover:opacity-100` section link (¶) | organism metadata (public) | inline | - | hover only | H | Anchor-link affordance invisible on touch. Low severity, not measured. |
| 26 | `components/ConfirmationDialog.tsx`, `ReviewPage/SequencesDialog.tsx`, `FilesDialog.tsx`, `DataUseTerms/*` | fixed modal overlays | - | fixed | - | - | OK (not measured) | Not measured. |

## Checked, no problem
- Sandwich/off-canvas drawer (#22): measured with drawer closed, docScrollW = innerWidth at 412, 390, 360.
- SequenceDownloadMenu (#20, F2): panel right edge within the viewport at 412, 390, 360 (r = 388, 366, 336).
- Anchored Headless menus/listboxes (#14, #15, #17): use floating-ui anchor, so they stay in the viewport. Not measured on the live site except via the code path.
- Combobox option panels (#18): `w-full` of their input wrapper; cannot be wider than the field.
- Fixed-position tooltips (#3, #4, #7, #10): `position: fixed` does not extend the document's scrollable overflow. Not measured on a tooltip that is actually open, so this is a code-level conclusion.

## Couldn't check
- **Search-form info tooltips (#8, #9)**: react-tooltip did not render any `.react-tooltip` node for ':r1R6lr:' or 'strict-tooltipsampleCollectionDateRange' even on mouse hover (the table-tip hover did render, so the tooltip harness works). Possibly children-based content, or a difference between production and main. Not pursued; the tap-open question from PR #6427 is therefore not answered here.
- **DownloadSubmittedDataButton (#21)**: needs a logged-in group with more than 500 entries.
- **ReviewPage / ReviewCard / ColumnMappingModal / Edit / Submission tooltips and menus (#2, #5, #6, #10, #11, #12, #16)**: logged-in pages. Read-only browsing rules forbid logging in.
- **Search preview modal download menu (#19, F3)**: the row tap in `repro-preview-download.js` did not open the preview modal on any device, so the menu was not reached.
- **DropdownMenu fallback path (#19, F3)**: Chromium uses anchor positioning, so the absolute fallback needs a browser without `position-area` support (not available: WebKit is not installed).
- **WebKit / real iOS**: iPhone 13 runs are Chromium approximations.

## Status note
The background run `06-floating-ui-review/repro-preview-download.js` finished but did not open the preview modal on any device (`modal:false`, so no row tap reached the modal). The preview-download menu (F3) therefore remains unchecked. Incidental non-mobile findings are in `/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/06-floating-ui-review-incidental.md`.
