# 13: incidental findings (not mobile-specific)

Found while measuring group pages. Not investigated further.

| id | sev | where | evidence | notes |
|---|---|---|---|---|
| I1 | low | https://pathoplexus.org/group/1 ("Automated Ingest from INSDC/NCBI Virus by Loculus") | Backend `GET https://backend.pathoplexus.org/groups/1` returns `address.line1` and `line2` as the literal string `"N/A"`, `state` "N/A", `postalCode` "N/A", country "Switzerland". The group page renders these as-is in the Address row. | Placeholder values published as address data. The group page shows them to anyone. Source of the placeholders is the ingest group creation, not the website. |
| I2 | low | https://pathoplexus.org/group/2080 (and other groups) | Group 2080 address has `state` "Dhaka " and institution "...Research " with a trailing space; group 2872 institution is long (`Hangzhou Health Supervision Institution`). Backend data, no trim. | Cosmetic. Group data is free text with stray whitespace. |
| I3 | low | https://pathoplexus.org/seqsets/PP_SS_2.2 (and PP_SS_3.2, 4.2, 5.2, 6.2: versions that do not exist) | HTTP 200, page body has only nav/footer. Backend `get-seqset-records?seqSetId=PP_SS_2&version=2` returns 404; `get-seqset` lists only version 1. `[seqSetId].[version].astro:44` falls back to the latest version for the header, but the records and stats are blank and no error is shown. | Silent empty page for a bad version. Should 404 or show an error box. |
