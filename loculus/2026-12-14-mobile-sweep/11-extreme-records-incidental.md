# 11 incidental findings (not mobile-specific)

| id | severity | location | evidence | note |
|---|---|---|---|---|
| 11-I1 | low | `website/src/components/SearchPage/Table.tsx:17`, `:82` | `MAX_TOOLTIP_LENGTH = 150`; `text.slice(0,150) + '..'` | Tooltip silently cuts values longer than 150 characters with no indication of the full length. Users cannot read the rest of a long author list from the table. |
| 11-I2 | low | LAPIS (lapis.pathoplexus.org, lapisVersion 0.9.3) | `.regex` with a single repetition above 1000 (e.g. `.{5000,}`) returns a JSON 400 "invalid repetition size" | Not a website bug. Documented in the skill suggestion: use explicit `.{1000}` copies. |
| 11-I3 | low | `website/src/components/SearchPage/Table.tsx:17`, `:82` | Cap is applied to the tooltip text, and the tooltip carries no "truncated, N chars" marker | Covered by 11-I1 above; listed for the record. |
| 11-I4 | low | `/seq/<acc>` "Show more" controls | The button text changes after the first click, so a scripted loop that re-queries by index loses its place (`PP_000RH5Q.1`, `PP_0085BAK.1`) | Harness issue for test authors; a stable test id on the control would help. Not a site bug for users. |
