# Skill suggestion: additions to `mobile-web-audit` from the docs-content sweep

Read against `claude-config/skills/mobile-web-audit/SKILL.md` (existing). My method agrees with it: pass rule `documentElement.scrollWidth <= clientWidth`, scale as corroboration only, and the metadata-format "Search available options" input is already on its known-regression list. Add these, do not create a new skill.

## Where this extends or differs from the existing skill

1. **Wait strategy.** The skill says `networkidle` (60 s timeout) plus about 1 s. On pathoplexus.org that made each page load take 10–60 s. `waitUntil: 'load'` plus a 1.2 s settle was enough for layout and was about 10x faster. Suggest the skill offer both, and say `networkidle` only when a page streams data.
2. **Root-cause probe for a table that widens a page.** `probe-allowed-values.js` reads the offending control's own width (an `<input>` with no width class takes its default size, 236 px at 14 px text). For the cell's min-content, clone it with `position:absolute;width:min-content;visibility:hidden` and read the width. Setting `style.width='min-content'` on a `<td>` does not shrink it, because table auto-layout ignores it; `probe-metadata-table.js` reported a misleading 269 px for that reason. Use the clone method.
3. **Docs and content sweep.** Pathoplexus has no sitemap (`/sitemap.xml` is 404). Build the page list from the link graph: start at `/`, `/docs/`, `/about/`, `/news/`, follow same-origin links on docs, about, news, governance, faq, contact, api-documentation paths, and skip `.pdf` links (they start a download and break `page.goto`). Script: `discover.js`.
4. **Per-page audit at 360 and 390 with a docs menu and search probe.** `docs-audit.js` opens the mobile docs menu, taps a link to confirm navigation, types into the docs search and measures the dropdown, plus checks code-block scrollers and image widths. Reusable for any docs site.
5. **Live-site content findings that belong in the skill's specifics:**
   - Off-canvas sandwich menu (`SandwichMenu.tsx:46`, `fixed … translate-x-full`) puts elements past the right edge on every page. The rect scan flags them; the document width is unaffected. Ignore them when `scrollWidth <= clientWidth`.
   - Docs search input 14 px: `DocsSearch.tsx:100` (`text-sm`); the header "Search by accession" input is 14 px on every page (`AccessionSearchBox.tsx:98`).
   - Astro routes any `.md` under `src/pages`. The pathoplexus overlay publishes `/docs/AGENTS`, `/docs/CLAUDE`, `/docs/GEMINI` as public pages (200), and Loculus's `/-testpage` is served on production (200).

## Scripts to ship with it

- `12-docs-content/discover.js` (link graph, writes `data/pages.json`)
- `12-docs-content/docs-audit.js` (98 URLs x 360/390, writes `data/audit.jsonl`)
- `12-docs-content/probe-allowed-values.js`, `probe-metadata-table.js` (root-cause probes; the second has the misleading cell-width method described above, so keep the first as the model)
