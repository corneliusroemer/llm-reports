# 01 Search table: incidental findings (not mobile-specific)

Source: sweep agent 01, from code already read for the search table (see 01-search-table.md).


| id | sev | file:line | evidence | note |
|---|---|---|---|---|
| I1 | low | `website/src/components/SearchPage/SearchFullUI.tsx:259` | Seen in source: `onClose={() => setIsColumnModalOpen(!isColumnModalOpen)}` | Toggles instead of setting `false`. Works while the modal is open, but a second close call would reopen it. Suggest `setIsColumnModalOpen(false)`. Not reproduced. |
| I2 | low | `website/src/components/common/FieldSelectorModal.tsx:111` | Seen in source and measured: 1000px empty `min-w-[1000px]` spacer | Dead width, clipped by `overflow-hidden`. No visible effect. Remove it. |

Not captured: browser console errors on the live search pages (I did not record console output, so none are reported).
