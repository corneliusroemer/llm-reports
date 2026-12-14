# 03 incidental findings (not mobile-specific)

Driven by the same scripts as `03-dialogs.md`. Items below are from code reading, plus one live observation.

| id | sev | file:line | evidence | note |
|---|---|---|---|---|
| I1 | low | `website/src/components/SearchPage/DownloadDialog/LinkOutMenu.tsx:71` and `:143` | Native `confirm()` for the recommended entry count, and `alert()` for URLs over 7400 chars | Blocking native dialogs. On cchf the "Nextclade (L)" link-out asked "recommended for at most 2000 sequences; you are attempting 3127". Live, observed. Worth replacing with the app's own modal, but not a bug per se |
| I2 | low | `website/src/components/SearchPage/DisplaySearchDocs.tsx:45`, `:49` | DialogPanel without `relative`; absolute close button resolves to the full-screen overlay | Desktop placement is code-read only. Phone measurement is in D3 |
| I3 | low (code smell) | `website/src/components/common/FieldSelectorModal.tsx:111`; `website/src/components/Group/ExistingGroupsModal.tsx:28`; `website/src/components/SeqSetCitations/SeqSetItemActions.tsx:153`, `:178` | Empty `<div className='min-w-[1000px]'>` used to force dialog width | Clipped and harmless on phones only because the panel has `overflow-hidden`; on desktop it sets the minimum width. Same as D4 |
