# 03 Dialogs and modals without login (pathoplexus.org: zika, cchf)

Driven by: `03-dialogs/lib.js` (helpers), `03-dialogs/dl-full.js`, `03-dialogs/other.js`, `03-dialogs/docs.js`, `03-dialogs/linkout.js`, `03-dialogs/probe-dl.js`. Screenshots in `03-dialogs/shots/`. Read-only: no download was triggered and no link-out was followed.

Devices: `android360` (360x740, custom), `iphone390` (iPhone 13 emulated on Chromium, WebKit not installed), `pixel412` (Pixel 7). Not run: mpox; cchf at 390 and 412 for the full pass.

## Findings

| id | sev | page + URL | device(s) | symptom | measured evidence | root cause | suggested fix | issue |
|---|---|---|---|---|---|---|---|---|
| D1 | low | zika/cchf `/search`: Download all entries, Customize columns, Tools menu, link-out modal, search docs | all three | Tap targets below 44px throughout the dialogs | Dialog close X 24x24 (download, fields, columns). Radio and checkbox inputs 16x16. Labels 20-30px tall (e.g. "Select all" 61x20, "Gzip" row 316x30). Field checkboxes with labels 20px tall (270 small items in fields modal). Tools menu items 36px tall. Search docs help icon 20x26; docs close 32x32. Link-out modal buttons 280x40-42 (near) | `common/BaseDialog.tsx:50` (close button, no padding); `SearchPage/DownloadDialog/OptionBlock.tsx:42` (radio has no size or padding wrapper); `common/FieldSelectorModal.tsx:180` (`h-4 w-4` checkbox; label `text-sm` at ~line 190); `SearchPage/DownloadDialog/LinkOutMenu.tsx:194` (`py-2 text-sm`, 36px); `SearchPage/DisplaySearchDocs.tsx:49` (`p-1`) | Give close buttons `p-2` (≥40px); make label rows `min-h-11` or pad the `<label>` (the whole row is already clickable); put checkbox and radio in a padded label. Not a blocker: rows are clickable | new (the mobile tap-target gap is not in any issue I found) |
| D2 | low | zika `/search`: Download all entries, aligned amino acid select; cchf: segment selects | 360, 390, 412 | Dropdowns use 14px text, which iOS Safari zooms into on focus | Computed `font-size` 14px on `select` in all three widths (zika gene select 192x22; cchf LMS/RdRp selects) | `common/Select.tsx:6` (`text-sm` in `styledSelectClasses`) | Use `text-base` (16px) on mobile: `text-base md:text-sm`. Could not confirm the zoom on WebKit | new |
| D3 | low | zika `/search`: mutation help icon, "Mutation search" dialog | 360, 390, 412 | Close X sits on the panel's outer edge, not inside it, because the panel is not the positioned ancestor | Close button rect 412: l372 r404, panel r396 (8px past panel edge). 360: l320-352 vs panel r344. On desktop (code-read only) the absolute button is placed relative to the full-screen overlay, so it would sit at the viewport corner, far from the panel | `SearchPage/DisplaySearchDocs.tsx:45` (DialogPanel has no `relative`), `:49` (`absolute right-2 top-2 p-1`) | Add `relative` to the DialogPanel class, as `common/BaseDialog.tsx:29` does | new |
| D4 | low (code smell) | any dialog using common FieldSelectorModal | 360-412 | Forced-width spacer: content is clipped, not visible | Spacer `min-w-[1000px]` is inside `overflow-hidden` panel. Panel stays 328-380 px and document does not overflow (sw == cw) | `common/FieldSelectorModal.tsx:111`; same pattern at `components/Group/ExistingGroupsModal.tsx:28`, `components/SeqSetCitations/SeqSetItemActions.tsx:153,178` | Replace with a `max-w-*`/`w-full` on the panel; a fixed-width spacer is a desktop hack that only happens to be harmless because of `overflow-hidden` | new |

Related existing: #6407 (open, "Download modal doesn't really work on mobile screens", no body text). My measurements show the Download dialog itself fits and scrolls at 360-412 px. The remaining mobile complaints in this dialog are density and tap-target issues (D1, D2), not clipping or overflow. #6988 (Tools dropdown off-screen) and #6802 (Tools text wrapping) are closed; the current menu is inside the viewport at 360, 390 and 412 (l8 r264).

## Checked, no problem

Download all entries (zika, cchf; 360/390/412 unless noted):
- Panel fits the viewport: 328 px at 360, 358 at 390, 380 at 412. Document `scrollWidth == innerWidth` and `visualViewport.scale == 1` in every state.
- Dialog is taller than the viewport on phones (panel 827 px zika at 412; 877 px cchf at 360). The overlay scrolls (scroll range 119-169 px) and the close X is reachable at scrollTop 0 (top 24 px).
- Background scroll: with `scrollY` at 400, a 600 px wheel over the open dialog leaves `window.scrollY` at 400 on all three devices. Body does not scroll through.
- Data type radios (zika 4 options, cchf 4 options): selecting each one updates the Download href correctly and the dialog layout is unchanged. The "Download" anchor and the copy button do not overflow.
- Data-use terms (cchf): the checkbox gates the Download anchor (`aria-disabled`/`href="#"` until ticked). Ticked state: metadata URL 824 chars (cchf), 620 (zika), sequence URLs 219-233 chars, all below `approxMaxAcceptableUrlLength` (7400, `routes.ts:13`). The URL is not displayed as text, so no long-URL overflow. The copy-URL button is present.
- Restricted-use radio ("Yes, include restricted data (What does it mean?)"): no clipped or overflowing element reported by the probe (clipped count 0); not inspected visually.
- Choose fields modal (zika, cchf): panel 328-380 px, list scrolls inside its `max-h-[60vh]` box (ch 444-503, sh 4452-5504), Select all/none, and the Close button at the bottom of the scroll list are reachable. The modal closes. No document overflow.

Customize columns (zika, 360/390/412):
- Panel fits (328-380 px). Inner list scrolls (sh 4452-4532 vs ch 398-503). Close at the end of the inner list reachable (bottom 620 at 360, 559 at 390). Outer X closes the modal. No document overflow.

Tools menu (zika: 4 items; cchf: 7 items; 360/390/412):
- Menu is 256 px wide, anchored inside the viewport (l8 r264). Cchf menu bottom at 732 px on a 740 px viewport. No overflow. Items are 36 px tall (D1).

Link-out data-use modal (cchf, 360 and 412): "Options for launching Nextclade (L)" panel 328/380 px; buttons 280x42 and 280x40 full width; close X reachable. Nothing was chosen, so no external URL was opened.

Search docs dialog (zika, 360/390/412): panel 328-380 px; scroll range present (sh 1600 vs ch 839 at 412); the "No mutation" heading (last section) is reachable with a wheel scroll; X closes it. No document overflow.

## Couldn't check

- Real iOS Safari: WebKit is not installed. D2 (zoom on select focus) and any `100vh`/bottom-bar effects are static findings on Chromium only.
- Restricted-Use confirmation dialog (`common/RestrictedUseDownloadDialog.tsx`): opened only for restricted sequences from sequence details/preview; no restricted entries reached without login.
- Download dialog "Active filters" section: only shown with an active filter; I did not apply one, so long filter values were not tested.
- Link-out long-URL alert (`LinkOutMenu.tsx:143`, >7400 chars): needs a link-out click that opens an external tab; the generated URL length was not measured.
- Mpox: not run. cchf at 390/412 full pass not run (cchf covered at 360 full pass and 412 modal pass).
- Citation modal: "how to cite" is a link to a page, not a modal, and was not measured.
- Background scroll was tested for the download dialog only, not the search docs or Customize columns dialogs.

## Incidental findings

See `investigations/2026-12-14-loculus-mobile-sweep/03-dialogs-incidental.md`.
