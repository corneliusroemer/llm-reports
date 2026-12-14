Scripts: see `02-search-form.md` (run via `02-search-form/form.js`; no separate script for these).

| id | severity | location | evidence | notes |
|---|---|---|---|---|
| I1 | low | `website/src/components/SearchPage/SearchForm.tsx` (Reset button, around line 317-325) | Reset uses `window.location.href = './'`, a full page reload. | Not a bug by itself; it drops all in-memory state and forces a reload. Only noticed while reading the code; not tested. |

No console or page errors observed in any run. Nothing else non-mobile found while sweeping the form.
