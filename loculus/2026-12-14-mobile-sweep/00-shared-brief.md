# Shared brief: Loculus mobile bug sweep (2026-12-14)

Read this whole file before starting. Your own area, number and output paths are in your prompt.

## Goal
Find mobile-specific UI bugs in the Loculus website as deployed on Pathoplexus. Loculus has almost no automated mobile testing. We want real, reproduced (or clearly evidenced) issues, each with a root cause in code (file:line) and a suggested fix. Negative results ("checked X at 360/390/412px, no problem") matter just as much — record them.

## Established so far (do not redo)
- Known bug: on search results, tapping a truncated table cell opens react-tooltip `id='table-tip'` (`website/src/components/SearchPage/Table.tsx:275`). Swiping the table sideways drags the open tooltip past the right edge; it is `position:absolute` relative to `ScrollContainer`'s outer `div.relative` (outside the `overflow-x-scroll` element), so it widens the document and the phone zooms out (pathoplexus.org/zika/search, Pixel 7: doc width 412->670, visualViewport.scale 1->0.61). Earlier fix #7850 (issue #6837) only capped tooltip width. Don't re-report this one, but DO report other places with the same mechanism.
- Repro script to copy the technique from: `00-tooltip-scroll-zoom/repro.js` (in this dir). Key measurements: `document.documentElement.scrollWidth` vs `innerWidth`, `visualViewport.scale`, `getBoundingClientRect()` of suspect elements, offending element = whichever element's rect.right > innerWidth.
- Main bug class: anything making `documentElement.scrollWidth > innerWidth` on a phone -> zoom-out / sideways wobble. Suspects: tooltips/popovers/dropdowns/Headless UI menus & comboboxes, `w-max`/`whitespace-nowrap`/fixed widths, wide tables outside a scroller, long unbroken strings (accessions, URLs, author lists), modals, sticky/fixed elements.
- Other classes: hover-only affordances; tap targets < ~44px or overlapping; inputs/selects/textareas with computed font-size < 16px (iOS zooms on focus); `100vh` vs mobile browser chrome; modals that can't scroll/close on small screens; content hidden behind fixed headers or the pinned scrollbar in `ScrollContainer.tsx`.
- Related history (read with `gh api repos/loculus-project/loculus/issues/<n>`): #6837, #7850, #7610 (removed a transform on the search form on wide screens only), #6427 (open: custom tooltips clickable on mobile), #6209, #3644. Before calling a finding new, search: `gh api -X GET search/issues -f q='repo:loculus-project/loculus is:issue <terms>' --jq '.items[]|"\(.number) \(.state) \(.title)"'` (the query MUST contain `is:issue` or `is:pull-request`). Only `gh api` works; `gh pr`/`gh issue`/GraphQL are blocked.

## Where things are
- Loculus source: `/home/user/loculus` (main at d4bc9d1, matches production search UI). Website: `/home/user/loculus/website/src`. Read `/home/user/loculus/AGENTS.md` and `website/AGENTS.md`.
- Live sites, READ-ONLY browsing: `https://pathoplexus.org` (production; organisms e.g. /zika /mpox /ebola-sudan /cchf /west-nile — check landing page for the real list) and `https://main.loculus.org`. NEVER log in, submit, or click anything that writes. Opening dialogs, menus, filters, downloads-dialog (without downloading big files) is fine.
- Example sequences: PP_0081VV4.3 (zika), PP_0080F27.1 (zika, long affiliations). Find a cchf (multi-segment) one via its search page.
- Playwright + Chromium preinstalled: `require('playwright')` works from any dir. Do NOT run `playwright install`. Devices: `devices['Pixel 7']` (412px), `devices['iPhone 13']` (390px; WebKit isn't installed, so run it on Chromium and call it an approximation), and a small Android: `{ viewport:{width:360,height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:3 }`. Use `page.tap()` for taps. Screenshots: deviceScaleFactor default is fine; keep only ones that evidence a bug or a clean pass.
- Proxy: if HTTPS fails TLS/403, read `/root/.ccr/README.md`.

## Rules
- Write only your own report `NN-<slug>.md` (top level of this dir) and your own workdir `NN-<slug>/` (scripts, screenshots, data). Create files with Bash heredoc (the Write tool is blocked for subagents). First line of the report: the script(s) that drove it.
- Report format: a table of findings: id, severity (high/med/low), page+URL, device(s), symptom, measured evidence (numbers), root cause file:line (or "unknown"), suggested fix, existing issue # or "new". Then "Checked, no problem" list. Then "Couldn't check" list with why.
- Don't edit `/home/user/loculus`. Don't push, comment, or open issues.
- Say plainly if you can't reproduce something; don't force findings. Hand back early (with partial work) if the task is much bigger than briefed.
- Don't guess elapsed time; use `date` if you need it.
- Hand back only a short summary (<=10 lines) plus your report path.

## Addendum: incidental findings (added after launch)
Anything else you notice along the way — non-mobile bugs, code smells with a concrete failure mode, broken links, wrong text, console errors, odd API responses — goes in a final section `## Incidental findings (not mobile-specific)` of your report, same columns (file:line, evidence, severity). Don't go hunting for these; just don't throw away what you see.

## Addendum 2 (supersedes the location in Addendum 1)
- Incidental (non-mobile) findings go in a **separate** report `NN-<slug>-incidental.md` at the top level, not a section of your main report. Only create it if you found something. If you already wrote an incidental section into your main report, move it.
- If you learned something reusable — a measurement technique, a site quirk, a gotcha, a script others could rerun — write `NN-<slug>/skill-suggestion.md` in your workdir: what the skill would be called, when it should trigger, the content (concise, runnable commands), and point to any scripts in your workdir that should ship with it. Only if there's something genuinely reusable.

## Addendum 3: round 2 (agents 09–14) — what round 1 found
Round-1 reports are 01–08 in this dir (read the ones relevant to your area; reuse their scripts, esp. `07-input-fonts-tap-targets/mobile-ui-checks.js`, `08-overflow-crawl-and-test-infra/` crawler, `03-dialogs/lib.js`). An Opus agent is verifying round 1 and writing `00-synthesis.md` — don't touch 00-* files.
Headline results so far (unverified summaries):
- Every real overflow bug so far is **interaction-triggered**: table-tip tooltip after tap+swipe (known); the "▼" accession link menu on /seq/ pages (`LinkWithMenuComponent.tsx:41`, `absolute left-0 w-48`, doc 412→449–463px). A page-load crawl of 73 URLs found zero overflow.
- But load-time overflow exists on pages the crawl didn't visit: `/group/2080` (chart card, GroupPage.tsx:260, 428px at 360) and `/docs/how-to/upload-raw-reads` (metadata table not in a scroller, OrganismMetadataTable.tsx:398, 475px); Keycloak login page +20px; small 6–8px spills on a docs organism select and a /seq header (SequencesDataTableTitle.astro:17).
- Inputs at 14px (`text-sm` overriding @tailwindcss/forms 16px) almost everywhere → iOS focus-zoom.
- Touch-specific: pinned table scrollbar thumb can't be dragged by touch (ScrollContainer.tsx mouse-only); date-range "strict" help label toggles the checkbox instead of showing help (DateRangeField.tsx:113-125); hover-only CustomTooltip/HoverTooltip sites; on screen.width ≤ 1024 a row tap opens a new tab (Table.tsx:238-245).
- Coverage gaps named: real iOS/WebKit, group pages, all docs pages, logged-out-reachable pages beyond the first ~30, long-value records, landscape/very narrow screens, revoked/revised sequence notices, citation box.
