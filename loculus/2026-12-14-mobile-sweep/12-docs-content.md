Driven by: `12-docs-content/discover.js` (link-graph crawl of pathoplexus.org docs/about/news; output `12-docs-content/data/pages.json`), `12-docs-content/docs-audit.js` (98 URLs x 360/390 px; raw `12-docs-content/data/audit.jsonl`, log `data/audit.log`, failing-page screenshots in `12-docs-content/shots/`), `12-docs-content/probe-allowed-values.js` and `probe-metadata-table.js` (root-cause probes of the metadata table). Table generated from `audit.jsonl`: `12-docs-content/data/page-table.md`.

# 12: docs and content pages, mobile (round 2)

## Summary

- **98 pages measured** at 360 and 390 px: 81 pages from the live link graph (landing, docs, about, news, policy, API, contact) plus the 17 organism `/…/submission/metadataformat` pages. **19 fail, 79 pass** on overflow.
- **Three overflow sources, two components.**
  1. Organism metadataformat pages (all 17): document 477 px at 360 and 390. Cause: the enum "Search available options" `<input>` in `OrganismMetadataTable.tsx` has no width class, so it is 236 px wide and drives the Description cell to 270 px. The table is 426 px in a 262 px container, with no scroller.
  2. `/docs/how-to/upload-raw-reads`: the same table component, same cause (475 px at 360, 476 at 390). This is the round-1 F2 finding, now with its root cause.
  3. `/docs/concepts/metadataformat`: 366 px at 360 (6 px). The organism `<select>` has no width constraint (`OrganismMetadataTableSelector.tsx:45`). Round-1 F8, confirmed. Clean at 390.
- **Docs search input is 14 px on every docs and about page** (`DocsSearch.tsx:100`, `text-sm`). iOS zooms on focus. The header "Search by accession" box and the allowed-values search box are also 14 px.
- **Docs navigation on a phone works.** Below `md` the sidebar collapses behind a 24x24 button. All 62 docs pages with a menu opened it, and a tap on another docs link navigated in every case. The button is below the 44 px target size.
- **Not a bug:** `/api-documentation` reports wide elements, but they are the closed off-canvas sandwich menu (`fixed`, `translate-x-full`). Document width is unaffected (scrollWidth 360 = clientWidth 360).
- Measurement note: under `isMobile` emulation `window.innerWidth` grows with content and hides overflow. All verdicts here use the nominal width and `documentElement.scrollWidth` vs `clientWidth`. `visualViewport.scale` is corroboration only (it dropped to 0.755 on the 477 px pages, 1.0 on clean ones, but it is not a sufficient test).

## Findings

| id | severity | page + URL | device(s) | symptom | measured evidence | root cause | suggested fix | existing issue |
|---|---|---|---|---|---|---|---|---|
| F1 | high | Organism metadata format, all 17 organisms, e.g. https://pathoplexus.org/zika/submission/metadataformat (also andv, chikungunya, cchf, dengue, ebola-bdbv, ebola-sudan, ebola-zaire, hmpv, marburg, measles, mpox, oropouche, rsv-a, rsv-b, west-nile, yellow-fever) | 360, 390 | Page scrolls sideways; the field table is clipped by the right edge and pinches the page to zoom 0.755 | scrollWidth 477 vs clientWidth 360 and 390 (overflow 117 / 87 px); table `right` 475, `width` 426, parent `clientWidth` 262 (`probe-metadata-table.js`). Search input 236 px wide; Description cell min-content 270 px (`probe-allowed-values.js`). | `website/src/components/OrganismMetadataTable/OrganismMetadataTable.tsx:364` (`AllowedValuesList` `<input>` has `border … rounded px-2 py-1 text-sm` and no `w-full`/`min-w-0`, so it takes its default `size`); `OrganismMetadataTable.tsx:398` (`<table>` with no overflow wrapper) | (a) Add `w-full min-w-0` to the input at line 364. (b) Wrap the `<table>` at line 398 in `<div className='overflow-x-auto'>` so any future wide cell scrolls instead of widening the page. (a) alone removes the overflow; (b) is the guard. | new |
| F2 | high | Docs "Upload raw reads" https://pathoplexus.org/docs/how-to/upload-raw-reads | 360, 390 | Same table as F1 (`RawReadsMetadataTable.astro` renders through `MetadataTableSection`). Page scrolls sideways. | scrollWidth 475 (360) / 476 (390); visible table `right` 475; zoom 0.758 / 0.821. Hidden `sr-only` tabs also carry 3,600 px tables, but they are clipped (`overflow-x: hidden`) and do not widen the page. | `OrganismMetadataTable.tsx:364` and `:398` as F1 | Same fix as F1. Fixes both pages. | new (round-1 F2) |
| F3 | low | Docs "Metadata format" https://pathoplexus.org/docs/concepts/metadataformat | 360 | Page 6 px wider than the screen; the organism dropdown is the widening element | scrollWidth 366 vs 360; `select#organism-select` `right` 365, `width` 333. Clean at 390. | `website/src/components/OrganismMetadataTable/OrganismMetadataTableSelector.tsx:45` (`<Select>` has no width constraint; the native select sizes to its longest option, "Andes Virus [Hantavirus]") | `w-full max-w-full` on the `<Select>` | new (round-1 F8) |
| F4 | med | Every docs and about page with the docs search box, e.g. https://pathoplexus.org/docs/ and https://pathoplexus.org/about/faq | 360, 390 | Focusing "Search documentation…" makes iOS Safari zoom in | computed font-size 14 px on all 112 page loads that render the docs search box (docs, about and news pages, both widths). Also 14 px: header "Search by accession" (`AccessionSearchBox.tsx:98`, `text-sm h-10`) on every page, and the allowed-values search input (`OrganismMetadataTable.tsx:370`, `text-sm`). Threshold 16 px. | `website/src/components/Navigation/DocsSearch.tsx:100` (`text-sm`) | `text-base sm:text-sm` on the input (and the same on `AccessionSearchBox.tsx:98` and `OrganismMetadataTable.tsx:370`). Pair with F1 (the same `<input>` family). | new (round-1 F4; agent 05 saw the same) |
| F5 | low | Docs sidebar toggle (every docs page, phone width) | 360, 390 | Menu button is a 24x24 target, under the 44 px guideline | `nav.docs-menu button` 24x24 at 390 | `website/src/components/Navigation/DocsMenu.tsx` (`DisclosureButton`, icon `w-6 h-6`, no padding) | Add `p-2 -m-2` (as `SandwichMenu.tsx:37` does) so the hit area is 40+ px without moving the icon | new |

## Full page list (pass/fail)

Pass = `documentElement.scrollWidth <= clientWidth` at that width. The 14 px docs-search font (F4) applies to every docs/about page and is not counted as a fail here.

| Page (pathoplexus.org) | Kind | 360 px | 390 px | Notes |
|---|---|---|---|---|
| / | about/policy/other | pass | pass | - |
| /about | about/policy/other | pass | pass | - |
| /about/citation | about/policy/other | pass | pass | - |
| /about/development-team | about/policy/other | pass | pass | - |
| /about/eb | about/policy/other | pass | pass | - |
| /about/faq | about/policy/other | pass | pass | - |
| /about/funding | about/policy/other | pass | pass | - |
| /about/governance | about/policy/other | pass | pass | - |
| /about/governance/annual-reports | about/policy/other | pass | pass | - |
| /about/governance/data-submission | about/policy/other | pass | pass | - |
| /about/governance/eb-guidelines | about/policy/other | pass | pass | - |
| /about/governance/legal-notice | about/policy/other | pass | pass | - |
| /about/governance/minutes | about/policy/other | pass | pass | - |
| /about/governance/pathoplexus-statutes | about/policy/other | pass | pass | - |
| /about/governance/sab-guidelines | about/policy/other | pass | pass | - |
| /about/governance/values | about/policy/other | pass | pass | - |
| /about/mailing-list | about/policy/other | pass | pass | fixed 152px element at top, not traced |
| /about/members | about/policy/other | pass | pass | - |
| /about/sab | about/policy/other | pass | pass | - |
| /about/terms-of-use | about/policy/other | pass | pass | - |
| /about/terms-of-use/data-use-terms | about/policy/other | pass | pass | - |
| /about/terms-of-use/open-data | about/policy/other | pass | pass | - |
| /about/terms-of-use/privacy-policy | about/policy/other | pass | pass | - |
| /about/terms-of-use/restricted-data | about/policy/other | pass | pass | - |
| /about/terms-of-use/terms-of-service | about/policy/other | pass | pass | - |
| /api-documentation | about/policy/other | pass | pass | off-canvas sandwich menu only, document width unaffected |
| /contact | about/policy/other | pass | pass | 2 broken images |
| /docs | docs | pass | pass | - |
| /docs/concepts | docs | pass | pass | - |
| /docs/concepts/accession | docs | pass | pass | - |
| /docs/concepts/data-sharing-with-insdc | docs | pass | pass | - |
| /docs/concepts/insdc-submission | docs | pass | pass | - |
| /docs/concepts/metadataformat | docs | FAIL 366px | pass | F1 overflow; zoom 0.986; F8 organism select |
| /docs/concepts/preprocessing | docs | pass | pass | - |
| /docs/concepts/seqset | docs | pass | pass | - |
| /docs/concepts/versioning | docs | pass | pass | - |
| /docs/how-to | docs | pass | pass | - |
| /docs/how-to/add-orcid-account | docs | pass | pass | - |
| /docs/how-to/add-remove-user-group | docs | pass | pass | - |
| /docs/how-to/approve-submissions | docs | pass | pass | - |
| /docs/how-to/authentication-api | docs | pass | pass | - |
| /docs/how-to/change-data-use-terms | docs | pass | pass | - |
| /docs/how-to/create-account | docs | pass | pass | - |
| /docs/how-to/create-group | docs | pass | pass | - |
| /docs/how-to/curator-sop | docs | pass | pass | - |
| /docs/how-to/edit-account | docs | pass | pass | - |
| /docs/how-to/edit-group | docs | pass | pass | - |
| /docs/how-to/edit-submissions | docs | pass | pass | - |
| /docs/how-to/generate-seqset | docs | pass | pass | - |
| /docs/how-to/remove-orcid-account | docs | pass | pass | - |
| /docs/how-to/report-sequence-issues | docs | pass | pass | - |
| /docs/how-to/revise-submissions | docs | pass | pass | - |
| /docs/how-to/revoke-sequences | docs | pass | pass | - |
| /docs/how-to/search-download-seqs-api | docs | pass | pass | - |
| /docs/how-to/search-sequences-website | docs | pass | pass | - |
| /docs/how-to/upload-raw-reads | docs | FAIL 475px | FAIL 476px | F1 overflow; zoom 0.758 |
| /docs/how-to/upload-sequences | docs | pass | pass | - |
| /docs/how-to/use-tools-and-add-new-ones | docs | pass | pass | - |
| /docs/how-to/view-submitted-sequences | docs | pass | pass | - |
| /news | news | pass | pass | - |
| /news/2024-08-27-hello-world | news | pass | pass | - |
| /news/2024-09-13-two-weeks | news | pass | pass | - |
| /news/2024-11-01-autumn-update | news | pass | pass | - |
| /news/2024-12-09-expanding-pathoplexus-mpox | news | pass | pass | - |
| /news/2025-04-16-spring-update | news | pass | pass | - |
| /news/2025-05-22-pathoplexus-rsv-and-hmpv | news | pass | pass | - |
| /news/2025-07-14-july-update | news | pass | pass | - |
| /news/2025-08-27-happy-birthday-world | news | pass | pass | - |
| /news/2025-11-18-november-update | news | pass | pass | - |
| /news/2025-11-28-expanding-pathoplexus-marburg | news | pass | pass | - |
| /news/2026-03-12-expanding-pathoplexus-arbos | news | pass | pass | - |
| /news/2026-05-11-andes-virus | news | pass | pass | - |
| /news/2026-05-19-ebola-bundibugyo | news | pass | pass | - |
| /news/2026-06-30-annual-report | news | pass | pass | - |
| /news/2026-06-30-june-update | news | pass | pass | - |
| /news/2026-07-22-july-update | news | pass | pass | - |
| /news/2026-08-26-expanding-pathoplexus-zika | news | pass | pass | - |
| /news/2026-08-27-pathoplexus-turns-two | news | pass | pass | - |
| /news/2026-09-22-announcing-raw-reads | news | pass | pass | - |
| /news/2026-10-02-expanding-pathoplexus-chikungunya | news | pass | pass | - |
| /news/2026-12-10-expanding-pathoplexus-oropouche | news | pass | pass | - |
| /andv/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /cchf/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /chikungunya/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /dengue/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /ebola-bdbv/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /ebola-sudan/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /ebola-zaire/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /hmpv/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /marburg/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /measles/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /mpox/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /oropouche/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /rsv-a/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /rsv-b/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /west-nile/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /yellow-fever/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |
| /zika/submission/metadataformat | organism metadataformat | FAIL 477px | FAIL 477px | F1 overflow; zoom 0.755 |

## Checked, no problem

- **All other docs pages** (concepts and how-to pages not in the failing list): pass at 360 and 390.
- **Code blocks**: 10 loads on `approve-submissions`, `authentication-api` and `search-download-seqs-api` have `<pre>` content wider than the box (up to 2,112 px), but every one is an `overflow-x: auto` scroller, so it scrolls and is not clipped. The 97-character URL token in upload-raw-reads wraps through the global `* { word-break: break-word }` in `website/src/styles/base.css:179-182`.
- **Markdown tables** on `docs/concepts/data-sharing-with-insdc`, `docs/concepts/insdc-submission`, `about/citation`: fit at both widths.
- **Docs search dropdown**: on `/docs` at 390 it spans x 32-358, 8 results, no page overflow after typing (`search.afterTypeScrollWidth` = width).
- **Docs sidebar on phones**: collapses to a disclosure below `md`. On `/docs` the menu has 62 links; its max right edge is 358 at 390 and 328 at 360 (inside the viewport). A tap on another docs link navigated on all 62 docs pages that have the menu.
- **News pages** (all 26 incl. 2026-12-10 Oropouche): pass.
- **About, governance, terms, FAQ, members, EB, SAB, funding, citation, contact, mailing list**: pass (except the noted fixed 152 px element on `/about/mailing-list`, see below).
- **`/api-documentation`**: wide elements are the closed sandwich menu, which is `fixed … translate-x-full` (`SandwichMenu.tsx:46`) and does not widen the document.

## Couldn't check / not done

- **In-page anchors under a sticky header**: not tested. Docs pages have no fixed header; `DocsMenu` is `sticky` only at `md` and up. The only top-fixed element on docs pages is the sandwich menu (off-canvas). A real "tap a heading link, check the target" run needs heading ids, which this site does not generate (no rehype autolink plugin in `website/astro.config.mjs`).
- **Fixed 152 px element at the top of `/about/mailing-list`** (360 and 390): not traced. Probably the mailing-list embed; no overflow, so not pursued.
- **The 30 governance PDFs** linked from `/about/governance/minutes` and `annual-reports`: download, not rendered; not checked.
- **Real iOS WebKit**: not installed. The 14 px focus-zoom finding (F4) is a computed-style measurement, not a device test.
- **Pathoplexus overlay CSS**: `monorepo/website/src/styles/extraStyles.css` contains only FAQ card and accordion rules. It has no `table`, `pre` or `overflow` rules, so there is no global table wrapper anywhere in the docs prose.
- **Organism-specific content beyond the table**: the metadata tables are generated from the live config, which lives in the pathoplexus repo, not here. Enum option lists were measured on the live site (zika, cchf, and the other 15 organisms agree on the 477 px result), not from config.

## Source map: which live docs pages come from where

- **Loculus repo** (`/home/user/loculus/website/src`, d4bc9d1): `layouts/DocLayout.astro` (docs shell, sidebar, search), `components/Navigation/DocsMenu.tsx`, `DocsSearch.tsx`, `styles/mdcontainer.css` (prose base, no overflow rules), `styles/base.css:179-182` (`* { word-break: break-word }`), `components/OrganismMetadataTable/*` (metadata tables on `/…/submission/metadataformat`, `/docs/how-to/upload-raw-reads` via `RawReadsMetadataTable.astro`, and `/docs/concepts/metadataformat` via `MetadataTable.astro`), `pages/api-documentation/index.astro`, `pages/-testpage/index.mdx`. Two docs MDX files exist here (`pages/docs/concepts/metadataformat.mdx`, `pages/docs/how-to/generate-seqset.mdx`); the overlay overrides both.
- **Pathoplexus overlay** (`/home/user/pathoplexus/pathoplexus/monorepo/website/src`, read-only clone): all live `/docs/*` pages (`pages/docs/**/*.mdx`, about 50 files), all `/about/*` (`pages/about/**`), all `/news/*` (`pages/news/*.mdx`, 22 files), `/contact` (`pages/contact/index.mdx`), the homepage FAQ (`components/IndexPage/FAQ.mdx`), and the overlay CSS (`styles/extraStyles.css`, which replaces the empty Loculus extension point).
- **The overlay also publishes three agent files** under `pages/docs/` (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`). See the incidental report.

## Method notes

- The crawl (`discover.js`) followed same-origin links from the landing page and every docs, about, news and policy page. PDFs were excluded from the audit (download links). Result: 111 pages, 81 HTML pages plus 30 PDFs.
- Organisms (17) are from the landing page search links. Metadataformat URLs are `/<organism>/submission/metadataformat` (200 for all 17).
- Round-1 agents 05, 07 and 08 measured some of the same pages with the innerWidth method; their docs results (`/docs/how-to/upload-raw-reads` 475 px, F8 6 px, F4 14 px) agree with this run.
- Run: 196 page-width loads (98 pages x 2 widths), 0 load errors.
