# Sensitivity sweep C: reports 11 to 14 (report only, nothing changed)

Scope: `11-extreme-records*`, `12-docs-content*`, `13-groups-and-charts*`, `14-viewport-edge-cases*` (reports, incidental files and workdirs). 350 files.

| # | Location | What | Rating |
|---|---|---|---|
| C1 | `11-extreme-records/data/details-mpox.tsv` (22,683,855 bytes, over 20 MB) | Column `submitter` holds email addresses in 472 rows, e.g. line 12104 `<email redacted>` (260 rows), `<email redacted>` (198), `<email redacted>` (6), `<email redacted>` (5), `<email redacted>` (3). Not public sequence metadata. | ask the user |
| C2 | `11-extreme-records/data/details-mpox.tsv` (other columns) | Emails also in `sequencedByContactEmail` (269 rows, e.g. line 18487 `<email redacted>`), `groupName` (249 rows, e.g. `<email redacted>`) and `sequencedByContactName` (12 rows, personal names). | ask the user |
| C3 | `11-extreme-records/outliers.json` lines 5114, 5119, 7982, 7987 | Same emails in `tok` fields: `<email redacted>`, `<email redacted>`. | ask the user |
| C4 | `11-extreme-records/data/details-mpox.tsv` (22.7 MB) and all four `details-*.tsv` | Size: the mpox download is the only file over 20 MB. Others: cchf 8.4 MB, zika 3.1 MB, outliers.json 139 KB. A public repo needs a decision on keeping or excluding these. | ask the user |
| C5 | `11-extreme-records/data/details-*.tsv`, column `ndata` | About 30,119 upload `fileId` values (`FILE_xxxxxxxx`), e.g. `FILE_001JWTD`, `FILE_003WJWT`. Internal upload IDs, not secrets. | ask the user |
| C6 | `13-groups-and-charts/loculus-info.json` (17 occurrences) | `"example":"<email redacted>"` in a metadata field definition. Probably a schema example copied from the public site, but it is a real-looking lab mailbox. | ask the user |
| C7 | `11-extreme-records.md:105` | Paraphrase of the user's decision: "The bulk metadata download was denied once by the permission classifier. The user then authorised downloads of zika, cchf and mpox." | ask the user |
| C8 | `14-viewport-edge-cases.md:5` | Host path `<repo>/...` revealed the macOS username (redacted). | ask the user |
| C9 | `12-docs-content/data/audit.jsonl` (14 hits), `12-docs-content/data/raw-docs_.txt` | Public pathoplexus role mailboxes (`bug@`, `help@`, `hello@`, `accounts@`, `curators@`, `submissions@`). | likely harmless |
| C10 | Container paths `/home/user/...` | `11-extreme-records/analyze.py:4`, `11-extreme-records/showmore.err:6`, `12-docs-content.md:154-155` (includes `/home/user/pathoplexus/...` read-only clone), `14-viewport-edge-cases/layout.js:4,53,66,144,165`, `interact.js:4,96,156`, `interact2.js:5-6`, `data/run-keyboard.log:5-6`. No secrets, only the generic username `user`. | likely harmless |
| C11 | `12-docs-content/data/pages.json`, `urls.json`, `page-table.md`, `audit.log` | Anonymous crawl lists include `/auth/login` and `/docs/how-to/*-account` paths. These are public page URLs with no sign of a logged-in session. | likely harmless |
| C12 | `11-extreme-records/data/details-*.tsv`, column `submitter` (non-email) | Submitter account handles, e.g. `insdc_ingest_user`, `grathos`, `eddylusamaki`, `brochuh`, `skanyerezi`, `biancar`, `annaparker_curator`. No emails. | likely harmless |
| C13 | Public author names in metadata (e.g. `11-extreme-records/shots/seq2-PP_007GH28.1-*`, authors list) | Public sequence metadata authors and institutions. | likely harmless |
| C14 | `13-groups-and-charts/loculus-info.json`, `GroupPage.prod-900ef1d.tsx` | Public hostnames only (`backend.pathoplexus.org`, `lapis.pathoplexus.org/...`). No env values. | likely harmless |
| C15 | `11-extreme-records/outliers.json:5610` and TSVs | Grep false positives only: "secretion" (a sample-site term), "Slovakia", "GASK-NKU", "maxToken" and "tok" fields. | likely harmless |

**Secrets:** none found. No tokens, API keys, passwords, cookies, Authorization headers, bearer strings, AKIA, ghp_, gho_, sk-, github_pat, or Keycloak credentials. trufflehog and gitleaks are not installed, so this was a keyword grep only.

**Screenshots:** 201 PNG files in scope (94 + 39 + 53 + 15). None is named login, auth, account, user, keycloak, profile or sign. Viewed a random sample of 10 (11: `PP_000QKSF.4-w390-load`, `seq2-PP_000US1H.1-360-menu0`, `seq2-PP_007GH28.1-360-menu0`, `showmore-PP_000T136.1-390`, `PP_007G8CX.1-w390-load`, `PP_000WMMB.1-w360-menu`, `seq2-PP_003224H.1-390-menu0`; 12: `pathoplexus_org_dengue_submission_metadataformat_w390`; 13: `grpC-w412-rotated-back`; 14: `zoom-zoom200_of_390_195px_-search`). None shows a logged-in state or personal data. Public author names only.

**Checked:** file sizes (`find -size +20M`), keyword grep for secrets, email extraction with counts per file and column, internal path, host and upload-ID patterns, the TSV submitter and contact columns, the JSON config, and the screenshot names and sample.
