# Skill suggestion: pathoplexus-lapis, finding extreme values with server-side regex

**Name:** add to `pathoplexus-lapis` (or a sub-section "Finding outlier records").

**When it should trigger:** finding the longest / largest / most-mutated records of an organism, testing UI against extreme values, or any "which record has the most X" question on LAPIS.

**Content:**
- Length probe without downloading records: `GET /<org>/sample/aggregated?<field>.regex=(?s)^.{N,}$` returns the count of records with a value of at least N characters. Only aggregated counts come back.
- RE2 caps one repetition at 1000, so `.{1500,}` returns a 400 "invalid repetition size". Write N as k copies of `.{1000}` followed by `.{r,}`. See `11-extreme-records/maxlen.sh` for a binary search.
- Get the accessions for a threshold with `fields=accessionVersion,...&limit=5`. See `11-extreme-records/longrecs.sh`.
- Numeric outliers: `totalSnps=100` and `totalDeletedNucs=1000` filters, plus `isRevocation=true` for revoked records. These are exact filters, no regex needed.
- Field-by-field sweep: loop over string fields from `databaseConfig`, skip non-string ones (they return 400 to `.regex`), and print counts above 300. Note that the loop has to tolerate ERR responses.

**Scripts to ship with it:** `11-extreme-records/probe-len.sh`, `maxlen.sh`, `longrecs.sh`.
