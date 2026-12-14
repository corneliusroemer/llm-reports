# Sensitivity sweep B: folders 06 to 10 (report only)

Scope: `06-*` to `10-*` in `/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/` (161 files: text, JSON, logs, JS, 41 PNG, one tgz). Nothing was changed.

## Findings

| # | File:line (or image) | Quote or description | Rating |
|---|---|---|---|
| 1 | `06-floating-ui-review.md:4` | `/home/user/loculus/website/src` (container path, username `user`) | ask the user |
| 2 | `06-floating-ui-review.md:67` | `/home/user/claude-devcontainer/investigations/2026-12-14-loculus-mobile-sweep/06-float...` (container path) | ask the user |
| 3 | `06-floating-ui-review-incidental.md:3` | `/home/user/loculus/website/src` (container path) | ask the user |
| 4 | `07-input-fonts-tap-targets.md:21` | `/home/user/loculus/website` (container path) | ask the user |
| 5 | `07-input-fonts-tap-targets/data/{android360,pixel7,iphone13}-static.json` lines 23449-23490 | `<email redacted>` (public project address, appears in page DOM) | likely harmless |
| 6 | `07-input-fonts-tap-targets/data/*-static.json` lines 26413-26484 | `input#password`, "Show password", "Forgot Password?" (Keycloak login form labels, no values) | likely harmless |
| 7 | `09-site-crawl/data/results.tsv` lines 197, 199, 200 | `KEYCLOAK_TOKEN_URL=` in docs code text, value cut off, host only public (`authentication.pathoplexus.org`) | likely harmless |
| 8 | `09-site-crawl/shots/auth_login_w360.png`, `auth_login_w390.png` | Anonymous Keycloak sign-in form, fields empty, no account data | likely harmless |
| 9 | `09-site-crawl/shots/group_397_w360.png`, `group_1717_w360.png`, `group_539_w360.png`, `group_2377_w390.png` | Public group pages: institution and street address, "Log in to see contact details" (contact hidden) | likely harmless |
| 10 | `06-floating-ui-review/shots/details-*.png`, `insdc-*.png`, `probe-hover.png` | Public sequence page: author names and institutions from sequence metadata (e.g. PP_0081VV4.3) | likely harmless (public sequence metadata) |
| 11 | `06-floating-ui-review.md` lines 25-44, 61 | "Logged-in" labels describe components read from source; line 61 says login was not used | likely harmless |
| 12 | `06-floating-ui-review/rt/` (extracted package, `react-tooltip-6.0.13.tgz`, 288 KB) | Vendored third-party npm package (MIT), not Loculus code | likely harmless (licence text kept) |
| 13 | `07-input-fonts-tap-targets/data/*-static.json` lines 24747, 24787 | `href="/user"`, `href="/submission/select-organism"`: public nav links | likely harmless |
| 14 | `10-tap-fuzzer/results/390/zika-search*.json` line ~8859 / ~14275 | "Secretaria de Salud, InDRE" (sequence metadata label) | likely harmless |

Counts: ask the user 4 (items 1-4), likely harmless 10 (items 5-14), not sensitive 0.

## What was checked

- Text grep (case-insensitive) for token, secret, password, passwd, authorization, bearer, cookie, api key, ghp_, gho_, github_pat, sk-, AKIA, session_, keycloak across all non-PNG files: only the hits in items 5-7, 13 and the docs text above. No real credentials, bearer headers, cookies or session IDs found. trufflehog and gitleaks are not installed, so they were not run.
- Emails, IPv4 addresses, internal hostnames, localhost ports, claude.ai links, upload IDs, env var dumps: only item 5 and the container paths in items 1-4 found.
- URL hosts: all public (pathoplexus.org, loculus.org, github.com, NCBI, etc.) plus the Keycloak hosts `authentication(-main).*`. No preview or internal hosts.
- Non-public routes in the data (submission, user, my_sequences, admin): appear only as nav link targets or in the crawl skip-list. No visits to logged-in pages were recorded.
- User or brief quotes in the markdown: none found (no "Cornelius", "the user said", or brief quotations).
- Size: no file over 20 MB; none over 1 MB in scope.
- Images: 41 PNG in scope. Read the 2 with "auth" in the name (`auth_login_w360.png`, `auth_login_w390.png`) and 9 randomly sampled others (group pages, docs page, `details-*` and `probe-hover` shots). None show a signed-in state or personal data beyond public sequence metadata and public group pages. The other 30 PNGs were not viewed.
