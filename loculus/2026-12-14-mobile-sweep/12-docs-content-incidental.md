Driven by: `12-docs-content/discover.js`, `12-docs-content/docs-audit.js` (raw data `12-docs-content/data/audit.jsonl`), and one-off `curl` checks listed below.

# 12: incidental findings (not mobile-specific)

| id | severity | where | evidence | notes |
|---|---|---|---|---|
| I1 | med | Agent instruction files published as public docs pages: https://pathoplexus.org/docs/AGENTS, https://pathoplexus.org/docs/CLAUDE, https://pathoplexus.org/docs/GEMINI | `curl` returns 200 for all three. Source: `/home/user/pathoplexus/pathoplexus/monorepo/website/src/pages/docs/AGENTS.md`, `CLAUDE.md`, `GEMINI.md`. Astro routes any `.md` under `src/pages`, so the files become public pages. The AGENTS.md body is written for AI agents about the Pathoplexus codebase (accession format rules). | Move them out of `src/pages/` (for example to `website/src/content` or a root-level folder), or exclude them from the page routes. Read the content before deciding; this report read only the first lines. |
| I2 | low | Test page served on production: https://pathoplexus.org/-testpage and /-testpage/ | `curl` 200 for both. Source: `website/src/pages/-testpage/index.mdx` (Loculus repo, stock). | Probably a dev fixture. Exclude it from production builds, or gate it. |
| I3 | low | https://pathoplexus.org/contact: two `<img>` with empty `src` | Audit `images` list on `/contact` at 360 and 390 px: 2 broken (`complete` and `naturalWidth` 0). | Find the contact-page image in the overlay (`monorepo/website/src/pages/contact/index.mdx`) and remove or fix the empty `src`. |
| I4 | low | https://pathoplexus.org/about/mailing-list: a fixed or sticky element 152 px tall at the top of the viewport at 360 and 390 px | Audit `fixedTop` for that page only. Not traced. | Likely a third-party embed. Check whether it covers page content on phones. |
| I5 | low | Round-1 note on the same class of issue: "Search by accession" header input at 14 px | Measured on every page (see main report F4). Source `website/src/components/Navigation/AccessionSearchBox.tsx:98`. | Mobile-specific, so listed in the main report as F4 as well. Kept here only for the cross-reference. |

## Not checked

- Typos and outdated text in the docs and news bodies: not read in full. Only the structure was measured.
- Broken internal doc links: not crawled for 404s beyond the 81 pages visited (all returned 200).
