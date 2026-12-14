# Skill suggestion: add a link-following crawler to mobile-web-audit

**Skill:** `mobile-web-audit` (exists in `claude-config/skills/mobile-web-audit/`). Do not create a new skill. Add the crawler below to its `scripts/` and one bullet under "Scripts".

**Gap it fills:** the skill's `load-overflow.js` only checks a fixed URL list. Round 1's 73-URL list missed the two load-time overflows (`/group/<id>`, `/docs/how-to/upload-raw-reads`). `crawl.js` discovers URLs by following same-origin links, so it finds pages nobody listed.

**Ships with it:** `09-site-crawl/crawl.js` (copy it into the skill's `scripts/`). Its config block is at the top. The skill's current pointer to `investigations/.../09-site-crawl/` will break if the investigation is archived, so copy the script rather than linking to it.

## When it should trigger
Asked to crawl or sweep a whole site for mobile overflow, to find pages not in a known list, or to check "every docs page" at phone widths. Also when a load-only URL list has come back clean and coverage is in question.

## What it does (run: `node crawl.js`; env overrides `CRAWL_BASE`, `CRAWL_CAP`, `CRAWL_OUT`; `node crawl.js --control` runs the positive control)
- Seeds from `/`. Reads only `<a href>` on visited pages. No sitemap exists on pathoplexus.org (`/sitemap*.xml` and `robots.txt` all return the 404 page).
- Priority queue: docs, about, news, policy, seqsets, API docs first (all visited); then organism landing/search; then `/seq/` and `/group/` samples; then the rest.
- Sampling: 3 query strings per path; 3 `/seq/<acc>` per referring organism; 10 `/group/<id>` total; cap 400 page keys (the cap is logged when hit).
- Policy skips: anything under submission, user, my_sequences, admin, logout, edit or review; `/auth/*` except `/auth/login` once; downloads by extension; `/seq/<acc>/<cat>/<file>`. External hosts are recorded, not followed.
- Measures every page at 360 and 390 (plus 412 for priority ≤1), with networkidle, a 1 s settle, and a scroll-to-bottom re-measure.
- Records status, final URL, console errors, page errors, failed requests, responses ≥400, and offending elements.
- After the crawl, checks every discovered link (internal, plus up to 150 external) and writes `broken-links.tsv`.

## Metric (must use this)
Overflow = `documentElement.scrollWidth - documentElement.clientWidth`. **Not** `innerWidth` and **not** `visualViewport.scale`. Under `isMobile` emulation innerWidth grows to the content width and hides the overflow (demo: `09-site-crawl/data/measure-demo.txt`: innerWidth 600, clientWidth 390, scrollWidth 600). Scale is recorded as corroboration only. On the Keycloak login page the page overflows by 20px with scale 1.

## Gotchas found while building it
- Offender JSON cells get truncated in TSV output. Re-measure the specific pages with `trace-offenders.js` (in `09-site-crawl/`) to get the element list.
- `waitUntil: 'networkidle'` alone is fragile. Use `load`, then `networkidle` with a timeout, then a settle.
- The link check is slow: 4041 internal targets at concurrency 4 took many minutes. Budget for it, or check only the targets from the sampled pages.
- 412px was measured only on prio ≤1 pages, so group pages (prio 2) have no 412 row.

## Coverage limits (put these in the skill, not just the report)
- Load-only: no taps or clicks. Tap-triggered overflow (the table tooltip, the ▼ accession menu) is not covered; the fuzzer in `10-tap-fuzzer/` does that.
- Chromium only. iPhone profiles are approximations.
- "Every docs page" is what link-following reaches. There is no sitemap, so a page with no inbound link from another visited page is missed.
