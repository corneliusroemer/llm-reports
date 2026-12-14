# Sensitivity sweep A: 00-* and 01-05 (report only, nothing changed)

Scope: 00-shared-brief.md, 00-synthesis.md, 00-skill-proposal.md, 00-agent-mistakes.md, 00-user-decisions.md, 00-verification/, 00-tooltip-scroll-zoom/, 01-search-table(.md, -incidental.md, dir), 02-search-form(...), 03-dialogs(...), 04-sequence-details(...), 05-nav-and-pages(...). 208 PNGs in scope.

Driven by: grep (case-insensitive) over text files in scope for token|secret|password|authorization|bearer|cookie|api key|ghp_|gho_|github_pat|sk-|AKIA|session_|keycloak|credential, plus email, host-path, IP, claude.ai, signed-URL patterns; `find -size` for big files; Read on login/auth screenshots and a 10-file sample.
gitleaks and trufflehog are not installed, so no dedicated secret scanner was run.

## Findings

| # | file:line or path | what it is | rating |
|---|---|---|---|
| 1 | 00-user-decisions.md (whole file, 5 lines) | Quotes the user's own design decisions (row-tap intent, download scope, "mobile coverage should be thin"). | ask the user |
| 2 | 00-shared-brief.md (whole file) | Internal coordinator brief: agent rules, addenda, round-2 plan. Not user words, but internal process text. | ask the user |
| 3 | 00-agent-mistakes.md (M1-P6 tables) | Process ledger naming internal tooling incidents, including an agent scheduling a reminder on the user's account (P2) and a classifier false positive (P3). Internal meta, no secrets. | ask the user |
| 4 | 00-shared-brief.md:16, :20, :25; 04-sequence-details-incidental.md:3; 05-nav-and-pages-incidental.md:3 | Container paths: `/home/user/loculus`, `/home/user/loculus/website/src`, `/root/.ccr/README.md` (proxy README path; no credential in it). | likely harmless (paths only; /root/.ccr is named, not read into the report) |
| 5 | 02-search-form/tipdebug.js:14; 04-sequence-details/runall.sh:2 | Absolute container path `/home/user/claude-devcontainer/investigations/...` in scripts. | likely harmless |
| 6 | 05-nav-and-pages/overflow.json lines 271, 459, 533, 534, 611, 1111, 1299, 1372, 1373, 1450, 1950, 2138, 2211, 2212, 2289 | Public contact addresses scraped from the footer/contact pages: bug@, hello@, <email redacted>. Organisation addresses, not private people. | likely harmless |
| 7 | 00-verification/shots/load-_group_2080-360.png (viewed) | Public group page: group name "IEDCR_Virology", institution name and street address. Institutional, not a person. | likely harmless |
| 8 | 04/05 sequence pages (text; e.g. 00-verification/shots/insdc-menu-open-pixel7.png, viewed) | Public sequence metadata, including host age/gender and sampling location. Public per the brief. | likely harmless |
| 9 | 05-nav-and-pages/login-{360,390,412,360-kc,390-kc,412-kc}.png and 00-verification/shots/load-_auth_login_returnTo_2F-360.png (all 7 viewed) | Anonymous Keycloak sign-in pages. Fields are empty, nothing typed, no account pages. | likely harmless (no logged-in content) |
| 10 | Random 10-file sample of non-login PNGs (00-tooltip-scroll-zoom/c-after-scroll.png; 00-verification/shots/load-_docs_how_to_upload_raw_reads-360.png, metatable-metadataformat-360.png, metatable-metadataformat_organism_zika-360.png, load-_group_2080-360.png, insdc-menu-open-pixel7.png; 01-search-table/shots/pixel7-zika-bottom.png, iphone13-mpox-bottom.png, small360-pinned-landscape.png, small360-pinned-portrait.png), all viewed | Anonymous public search, docs, group and sequence pages. No login, no personal data, no tokens or URLs with keys. | likely harmless |

Note on item 10: the sample is from `shuf` of the in-scope PNGs excluding login/auth/account/user/kc names, so it is 10 files, not a review of all 208 images.

## Negative results (nothing found)

- Secrets: no matches for token, secret, password, passwd, authorization, bearer, cookie, api_key, ghp_, gho_, github_pat, sk-, AKIA, or session_ in any in-scope text file. The only "keycloak" hits name the product or the sign-in page, with no credentials. No email besides the three pathoplexus.org public addresses (item 6). No IP addresses, no internal hostnames, no claude.ai session links, no signed URLs with key/token/sig parameters, no upload IDs.
- Personal data: no private individuals' names, phones or emails found. Author names in sequence screenshots are public sequence metadata (item 8).
- Size: no file over 5 MB and none over 20 MB in scope.
- Logged-in traces: none found. All reports state browsing was anonymous.

## Couldn't check

- trufflehog and gitleaks not installed, so no entropy- or pattern-based scan beyond the grep above.
- 191 of the 208 PNGs were not viewed; only the login/auth screenshots (7) and a 10-file sample were.
- Binary files other than PNG (none expected) were not opened.
- 00-synthesis.md changed on disk during the sweep; the grep ran against the version present at scan time.
