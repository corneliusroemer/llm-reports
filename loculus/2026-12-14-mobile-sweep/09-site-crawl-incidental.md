Driven by: `09-site-crawl/crawl.js` and the `broken-links` / `console.tsv` outputs in `09-site-crawl/data/`. Main report: `09-site-crawl.md`.

# 09 incidental findings (not mobile-specific)

| Finding | Where | Evidence | Severity |
|---|---|---|---|
| External links on the FAQ return 404/410, with NIAID Flickr and NIH image links | `/about/faq` (source: find via the `pages/about` content; not located in `website/src`) | `data/broken-links.tsv`: `flickr.com/photos/niaid/...` 404 (5 links), `flickr.com/photos/niaid/` 410, an NIH `.jpg` 404 | low |
| News links to external sites return 403 or 404 or 503 | `/news/2025-04-16-spring-update`, `/news/2024-09-13-two-weeks`, `/news/2024-11-01-autumn-update`, `/news/2025-08-27-happy-birthday-world` | `data/broken-links.tsv`: `cphl.go.ug` 503, `pasteur-network.org/...bangui/` 404; `uwc.ac.za`, `insa.min-saude.pt`, `thelancet.com`, `science.org`, `niaid.nih.gov` 403. The 403s may be bot blocking of a generic user-agent, so verify in a browser before editing. | low |
| Contact page font fails: a third-party Zoho font returns 404 and is blocked by CORS | `/contact` (Zoho Desk widget, not in this repo) | `data/console.tsv`: `static.zohocdn.com/.../LatoLatin-Regular.woff2` 404 and CORS block, at all three widths | low |
| Mailing-list page logs a storage-access permission error | `/about/mailing-list` (embed, not in this repo) | `data/console.tsv`: `requestStorageAccess: Permission denied.`, 2 per width. Benign, but noisy. | low |

Checked, no issue: all 4041 internal link targets returned 2xx or 3xx (`data/broken-links.tsv`, scope `internal`). All 257 visited pages returned HTTP 200.
