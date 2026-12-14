Driven by: `09-site-crawl/crawl.js` (BFS crawler, config block at top), `09-site-crawl/trace-offenders.js` (element trace on overflowing pages), `09-site-crawl/measure-demo.js` (the measurement demo). Raw data: `09-site-crawl/data/results.tsv` (686 rows: 257 URLs × 360/390, 172 × 412), `data/pages.tsv`, `data/console.tsv`, `data/broken-links.tsv`, `data/summary.json`, `data/crawl.log`, screenshots in `09-site-crawl/shots/`.

# 09: link-following site crawl, pathoplexus.org

## Finding that affects round 1: measure overflow with clientWidth, not innerWidth

Under `isMobile` emulation Chromium widens `window.innerWidth` to the content width when a page overflows. A `scrollWidth > innerWidth` test then never fires. The same page measured both ways (`09-site-crawl/data/measure-demo.txt`, 390px viewport, a 600px-wide div):

| Emulation | innerWidth | clientWidth | scrollWidth | visualViewport.scale | overflow by innerWidth | overflow by clientWidth |
|---|---|---|---|---|---|---|
| `isMobile: true` | 600 | 390 | 600 | 0.65 | **0** | **210** |
| `isMobile: false` | 390 | 390 | 600 | 1 | 210 | 210 |

The overflow test should be `document.documentElement.scrollWidth - document.documentElement.clientWidth`. `visualViewport.scale` is not reliable: it stayed at 1 in the non-mobile run, and the Keycloak login page overflows by 20px at scale 1. Scale is corroboration only.

Round 1's crawler (`08-overflow-crawl-and-test-infra/crawl.js`, MEASURE) computes `iw = window.innerWidth` and compares `scrollWidth` with it, with `isMobile` on. Its "zero overflow on 73 URLs" result therefore cannot be trusted. The same URLs overflow by clientWidth (see the table below, e.g. `/group/2080`). Round-1 measurements that used innerWidth should be re-run.

## Summary

- 257 URLs visited on pathoplexus.org (686 loads). The run hit no cap (cap 400, 257 accepted). Every load returned HTTP 200. No login, submission or write paths were visited; the login page was visited once.
- **16 URLs overflow** by the clientWidth rule (load or after scroll). 241 are clean at every width measured.
- Overflow is in four places: `/docs/how-to/upload-raw-reads` and the metadata-format docs page (unscrolled metadata table and organism select), the 10 sampled `/group/<id>` pages (chart card), and the Keycloak login page.
- No internal broken links (0 of 4041 internal targets). 14 of 150 external targets return 403, 404, 410 or 503 (the 403s may be bot blocking of this crawler, not real breakage; see below).
- No page failed to load at 360/390/412. No page has a `visualScale` below 1 without an overflow.

## Overflow verdicts (clientWidth rule, from `data/results.tsv`)

| Page | 360 overflow px | 390 | 412 | Cause | Source |
|---|---|---|---|---|---|
| `/docs/how-to/upload-raw-reads` | 115 (scroll 475) | 86 | 63 | Metadata table not in a scroller; `w-full` table wider than the screen | `website/src/components/OrganismMetadataTable/OrganismMetadataTable.tsx:398` (rendered by `components/RawReadsMetadataTable.astro`). Component, not content. |
| `/docs/concepts/metadataformat?organism=andv&fieldType=inputFields` | 117 | 87 | 65 | Same table, input-fields view | `OrganismMetadataTable.tsx:398` (via `components/MetadataTable.astro`) |
| `/docs/concepts/metadataformat?organism=yellow-fever` | 117 | 87 | 65 | Same table | `OrganismMetadataTable.tsx:398` |
| `/docs/concepts/metadataformat` (base) | 6 | 0 | 0 | Organism `<select>` is 365px wide, wider than the 360px viewport; intrinsic width from long option labels | `website/src/components/OrganismMetadataTable/OrganismMetadataTableSelector.tsx:49` (`border p-2 rounded-md`, no width constraint). Mostly fine. |
| `/docs/concepts/metadataformat?organism=andv&fieldType=generatedFields` | 6 | 0 | 0 | Same select | as above |
| `/group/232`, `/group/1`, `/group/397`, `/group/1618`, `/group/199`, `/group/539`, `/group/2377`, `/group/2080`, `/group/3532`, `/group/1717` (10 pages) | 68 (scroll 428) | 39 (scroll 429) | not measured (prio 2) | Chart card `div.max-w-2xl.mx-auto.px-10` ("Cumulative submissions over time") right edge at 428; the Chart.js canvas inside it is wider than the screen | `website/src/components/User/GroupPage.tsx` (chart card, ~line 260) and `website/src/components/User/CumulativeSubmissionsChart.tsx` (Chart.js line chart). Component. Exact widening element not pinned to one line. |
| `/auth/login?returnTo=%2F` | 20 (scroll 380) | 20 (scroll 410) | not measured | Keycloak "New user? Register" block (`div#kc-info`, `.login-pf-signup`) right edge at 380 | Keycloak theme on `authentication.pathoplexus.org`, not in this repo. scale 1, so visualViewport would have missed it. |

The 10 group pages all have identical numbers, which fits one shared template. Their 412px values were not measured.

The docs pages' tables are inside collapsed sections (`div.transition-all`) that are clipped; those table rows do not count.

Suggested fixes (unverified):
- Metadata table: wrap it in `<div class='overflow-x-auto'>` (the other tables on the site already use this pattern, e.g. `OrganismMetadataTable.tsx:364`).
- Select: add `max-w-full` (or `w-full min-w-0`) to the select class at `OrganismMetadataTableSelector.tsx:49`.
- Chart card: give the canvas a bounded container (`relative w-full`, Chart.js `responsive: true, maintainAspectRatio: false` in a fixed-height wrapper), and add `min-w-0` to the card.
- Keycloak: outside this repo; report to the Keycloak theme owners.

Existing issue numbers: none checked for these in this sweep. Round 1's notes name `/group/2080` (GroupPage.tsx:260, 428px at 360) and `/docs/how-to/upload-raw-reads` (OrganismMetadataTable.tsx:398, 475px) as the same two bugs; the numbers match this crawl.

## Not overflowing on load, but interaction-triggered (not covered)

This crawl does not tap or click. Known tap-triggered overflows (the table tooltip, the `▼` accession menu on `/seq/` pages) are not measured here. The 57 `/seq/` pages visited were all clean on load.

## Broken links

- Internal: 0 of 4041 internal targets returned 4xx/5xx (`data/broken-links.tsv`, scope `internal`).
- External: 14 of 150 targets failed (`data/broken-links.tsv`, scope `external`). Caveat: the 403s came from a plain GET with a generic user-agent and may be bot blocking, not dead links.

| Target | Status | Linked from |
|---|---|---|
| `https://www.niaid.nih.gov/` | 403 | `/about/faq` |
| NIH news image (`nih.gov/.../niaid-03.jpg`) | 404 | `/about/faq` |
| `flickr.com/photos/niaid/...` (5 photo links) | 404 | `/about/faq` |
| `flickr.com/photos/niaid/` | 410 | `/about/faq` |
| `thelancet.com/.../PIIS2666-5247(24)00263-5/fulltext` | 403 | `/news/2025-08-27-happy-birthday-world`, `/news/2024-11-01-autumn-update` |
| `science.org/content/article/new-scientist-run-virus-database...` | 403 | `/news/2025-08-27-happy-birthday-world`, `/news/2024-09-13-two-weeks` |
| `cphl.go.ug/` | 503 | `/news/2025-04-16-spring-update` |
| `uwc.ac.za/` | 403 | `/news/2025-04-16-spring-update` |
| `insa.min-saude.pt/` | 403 | `/news/2025-04-16-spring-update` |
| `pasteur-network.org/.../institut-pasteur-de-bangui/` | 404 | `/news/2025-04-16-spring-update` |

The NIAID/Flickr links on `/about/faq` look stale; the content owner should check them. These are incidental to mobile.

## Console errors and failed requests

Per page, identical at 360/390/412 unless noted (`data/console.tsv`):

- `/contact`: the Zoho Desk font `static.zohocdn.com/.../LatoLatin-Regular.woff2` returns 404 and is blocked by CORS (`Access to font ... blocked by CORS policy`). 1 console error, 1 failed request, 1 bad response per width.
- `/about/mailing-list`: `requestStorageAccess: Permission denied.` (2 console errors per width). Benign browser message from an embed.

No other page logged a console error, page error, failed request or response ≥400.

## Coverage

- Pages visited: 257 (landing 1; docs 35; about 24; news 22; seqsets; API docs; contact; 17 organism landing/search pages plus query variants; 57 `/seq/` samples; 10 `/group/` samples; the login page once).
- Priority-0 coverage (docs, about, news, policy, seqsets, API docs, contact): 86 pages, all visited by link-following. There is no sitemap, so a page with no link from a visited page would be missed. The docs list in the source is only 3 `.mdx` files, so I could not verify the docs list independently.
- Dropped by policy (not visited): 894 links (522 login/auth repeats, 372 skip-policy: submission, user, admin, edit, downloads). 256 query-string variants beyond 3 per path. 5560 `/seq/` links beyond 3 per organism.
- `/group/` sampling: 10 groups, the cap.
- Not run: **main.loculus.org**. The full pathoplexus.org run took about 30 minutes, too long for the foreground window, so no second pass was made.

## Checked, no problem

- Landing page, `/seqsets`, `/news/*`, `/about/*`, `/docs/*` except the two docs pages above, `/api-documentation`, `/contact`: clean at 360, 390 and 412, on load and after scroll to bottom.
- All 57 `/seq/` samples and all 17 organism search and landing pages: clean on load, measured with clientWidth (search pages sampled with ≤3 query variants).
- Every page: HTTP 200 on the final URL; no redirect off-origin except the login page.

## Couldn't check

- Tap, click and swipe triggered overflow (not in a load crawl).
- main.loculus.org (not run).
- Real WebKit or iPhone (Chromium with an iPhone-style UA only).
- The `/seq/` accession-link menu and the table tooltip (round 1's known bugs) were not reproduced by this crawl.
- The Keycloak login page's source (external).

## Tooling

- `09-site-crawl/crawl.js` is reusable. Config at the top; env overrides `CRAWL_BASE`, `CRAWL_CAP`, `CRAWL_OUT`; `--control` runs the positive control (600px div at 390px: overflowPx 218, detected).
- `09-site-crawl/skill-suggestion.md`: add the crawler to the existing `mobile-web-audit` skill.
