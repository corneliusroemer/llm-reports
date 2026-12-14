# 04 Sequence details, incidental findings (not mobile-specific), 2026-12-14

Found while driving `04-sequence-details/measure.js`. Not reproduced live unless stated. Source at `/home/user/loculus/website/src`.

| id | sev | file:line | evidence | note |
|---|---|---|---|---|
| I4-1 | low | `components/SequenceDetailsPage/DataTableEntryValue.tsx:144-146` | Code reading. `FileSizeComponent` calls `fetch(url, {method:'HEAD'})` with no `.catch`. It runs `Number.parseInt(contentLength!)`, so a missing or non-exposed `Content-Length` gives `NaN`. `prettyFormatBytes(NaN)` then renders `NaN undefined`. | Not reproduced. Needs a file list whose host omits Content-Length on HEAD. The unhandled rejection on fetch failure is the same code path. |
| I4-2 | low | `components/SequenceDetailsPage/MutationBadge.tsx:123-140` | Code reading. The "Show more"/"Show less" `Button` is a direct child of `<ul>`. Only `<li>` is valid there. | Invalid HTML, minor accessibility issue. Renders fine. |
| I4-3 | nit | `components/SequenceDetailsPage/MutationBadge.tsx:17` | `overflow-auto` on an `inline` span has no effect. | Dead class. |

No uncaught page errors on any of the 12 runs (pixel7, iphone13, android360 x 4 pages).
