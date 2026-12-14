# 06 incidental findings (not mobile-specific)

Found while reviewing floating UI in `/home/user/loculus/website/src` (main d4bc9d1). Not investigated further.

| id | file:line | evidence | severity |
|---|---|---|---|
| I1 | `website/src/components/SequenceDetailsPage/LinkWithMenuComponent.tsx:41` vs `website/src/components/SearchPage/DownloadDialog/LinkOutMenu.tsx:225` | Two Headless menus for the same kind of dropdown; one is anchored, the other hand-positioned (the mobile overflow in report 06, F1). Inconsistency, not a crash. | low |
| I2 | `website/src/components/common/HoverTooltip.tsx`, `website/src/utils/CustomTooltip.tsx` | Tooltips never set `openOnClick`, so they are hover-only by design and depend on emulated mouseenter on touch. Same area as #6427. | low |
| I3 | `website/src/components/SearchPage/fields/DateRangeField.tsx:102-116`, `website/src/components/SearchPage/fields/MultiFieldSearchField.tsx:41` | In a live probe on https://pathoplexus.org/zika/search, these info tooltips did not render on mouse hover (the table-tip tooltip did). Could be content not rendering, which would also affect desktop. Needs a desktop check. | med (unverified) |
| I4 | `website/src/components/SearchPage/DownloadDialog/DownloadSubmittedDataButton.tsx:130` | The reason the button is disabled (limit of 500 entries) is shown only on hover (`invisible group-hover:visible`), so it is invisible on touch and to keyboard users. | low |
| I5 | `website/src/components/OrganismMetadataTable/OrganismMetadataTable.tsx:312` | Copy-link (¶) button is `opacity-0` until hover and has only a `title`. | low |
