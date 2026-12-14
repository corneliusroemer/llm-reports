# 11: extreme records on a phone

Scripts and outputs are in `11-extreme-records/`. The first line of each script's header says what it does.
- Data: `data/details-{zika,cchf,mpox}.tsv` (full metadata, `sample/details?dataFormat=tsv`, no sequences; 3.1 MB, 8.4 MB, 22.7 MB). `data/outliers.json` is the per-field summary. `data/fields-*.txt` are the field lists.
- Outlier computation: `analyze.py` (run with `python3 -I`).
- Probes (aggregated counts and regex, used before the downloads): `probe-len.sh`, `maxlen.sh`, `longrecs.sh`.
- Mobile checks: `seq-check.js`, `seq-check2.js` (load plus every link menu), `menu-culprit.js`, `showmore2.js` (expands "Show more" in page), `wrapcheck.js`, `longtext.js`, `pagetext.js`, `search-tip2.js` (corrected step order), `tip-cols.js`.
- Outputs: `seq-check.out`, `seq-check2.out`, `menu-culprit.out`, `showmore2.out`, `search-tip2.out`. Screenshots are in `shots/`.

Measurement: overflow is `documentElement.scrollWidth > documentElement.clientWidth`. `innerWidth` is not used. `visualViewport.scale` is recorded only as corroboration. Devices are Chromium with `isMobile` at 360x740 and 390x844 (iPhone 13 approximation; no WebKit), plus Pixel 7 (412x915) for the tooltip repro.

## Findings

| id | severity | page + URL | device | symptom | measured evidence | root cause | suggested fix | issue |
|---|---|---|---|---|---|---|---|---|
| 11-A | med | `/seq/<acc>` with a "▼" link menu, e.g. `PP_007G8CX.1`, `PP_000ZG0K.1`, `PP_0081VV4.3`, `PP_000T136.1`, `PP_000US1H.1`, `PP_0083WS5.1` | 360, 390 | Opening the "▼" menu widens the document, so the page zooms out | 360: sW 393-395 vs cW 360 (scale 0.91-0.94). 390: sW 448-451 vs cW 390 (scale 0.86-0.90). Culprit: the menu panel `absolute left-0 mt-2 w-48` at R 393-451 | `website/src/components/SequenceDetailsPage/LinkWithMenuComponent.tsx:41` | Constrain the panel to the viewport (e.g. `right-0` when the trigger sits in the right half, or `max-w-[calc(100vw-2rem)]`), or use fixed positioning on small screens | Round-1 class; no existing issue found (the `gh api search/issues` query returned nothing, so recheck before filing) |
| 11-B | med (known bug, reproduced with the correct step order) | `/zika/search` with long-value columns on | 412 (Pixel 7), 390 | After tapping a truncated Authors cell with the table scrolled partway right, then scrolling the table back to scrollLeft=0 with the tooltip open, the page widens | 412: sW 670 vs cW 412, scale 0.61, tooltip L 285 R 665. 390: sW 670 vs cW 390, scale 0.58, tooltip L 307 R 665 | `website/src/components/SearchPage/Table.tsx:275` (`Tooltip id='table-tip'`, absolute, outside the `overflow-x-scroll` scroller) | Use `positionStrategy='fixed'` or move the tooltip inside the scroller | Known (#6837, #7850); this is the repro, not a new bug |
| 11-C | low | `/zika/search`, 360 | 360 | Tapping the Authors cell (in view, table at scrollLeft 619) did not open the tooltip, so this run is inconclusive at 360 | `search-tip2.out` shows `tip: null` after the tap | unknown | Recheck with a touch-screenshot | new (inconclusive) |

Long values do not make the search-table bug worse. Tooltip text is capped at 150 characters (`Table.tsx:17`, `:82`). The tallest tooltip measured is 70px, so the tooltip is always about the same size, whatever the record.

Long values do not make 11-A worse either. The menu is a fixed 192px panel, and its position depends on where the cell sits.

## Outlier records (full downloads, 2026-12-14)

Row counts match `/sample/aggregated` with no filter: zika 3130, cchf 8817, mpox 18620.

| organism | field | longest value (chars) | accession | notes |
|---|---|---|---|---|
| mpox | stopCodons | 10183 | `PP_000T136.1` | unbroken comma-joined token, 951 list items; rendered only after "Show more" (171 disclosures on the page) |
| mpox | frameShifts | 6276 | `PP_000US1H.1` | REVISED; token 6276 chars |
| mpox | authorAffiliations | 2971 | `PP_0031VY3.1` | 120 list items |
| mpox | authors | 1251 | `PP_000ZG0K.1` | 8 more records at 1251 |
| mpox | comment | 610 | `PP_0085BAK.1` | also sequencingProtocol 440, dehostingMethod 408 |
| mpox | rawReads | 351 | `PP_0083WS5.1` | JSON array, one token of 351 chars |
| cchf | stopCodons_L | 1560 | `PP_000RH5Q.1` | REVISED; unbroken token; the largest cchf value |
| cchf | frameShifts_L | 931 | `PP_003224H.1` | unbroken token |
| cchf | stopCodons_M | 383 | `PP_0047VKG.1` | unbroken token |
| cchf | frameShifts_M | 375 | `PP_00322C1.2` | |
| cchf | authors | 645 | `PP_000QKSF.1` (4 versions, `PP_000QKSF.4` is latest) | 70 list items |
| cchf | versionComment | 189 | `PP_000R742.5` | |
| zika | authors | 1463 | `PP_007G8CX.1` (also `PP_007G9MB.1`, `PP_007GBZK.1`) | 184 list items |
| zika | authorAffiliations | 607 | `PP_0081VV4.1` (latest `PP_0081VV4.3`) | 19 list items |
| zika | frameShifts | 386 | `PP_007GH28.1` | unbroken token |
| zika | sequencingProtocol | 285 | `PP_0080EYF.1` | |

The longest unbroken tokens are `stopCodons` (mpox 10183), `frameShifts` (mpox 6276), and `stopCodons_L` (cchf 1560). All other fields stay under 2000 characters.

### Version and revocation

| organism | max version (accession) | versionStatus counts | isRevocation=true |
|---|---|---|---|
| zika | 3 (`PP_0081VV4.3`) | LATEST 3089, REVISED 41, REVOKED 0 | 0 |
| cchf | 5 (`PP_000PTKP.5`) | LATEST 3247, REVISED 5288, REVOKED 282 | 121 (e.g. `PP_000PTKP.5`, `PP_000PTLM.4`; versionComment is a long INSDC re-ingest note) |
| mpox | 4 (`PP_000T3TP.4`) | LATEST 15972, REVISED 2303, REVOKED 345 | 345 (e.g. `PP_001591C.2`, `PP_001592A.2`; versionComment is an EB-resolutions URL) |

## Pages checked

### Seq pages at 360 and 390 (load, then each link menu, then each "Show more" in order)

| accession | organism / feature | 360 load | 360 after menu | 390 load | 390 after menu | "Show more" expanded |
|---|---|---|---|---|---|---|
| `PP_007G8CX.1` | zika, authors 1463 | sW=cW 360 | sW 393 | sW=cW 390 | sW 451 | n/a (no Show more on load tests) |
| `PP_0031VY3.1` | mpox, affil 2971 | sW=cW 360 | sW 393 | sW=cW 390 | sW 451 | n/a |
| `PP_000ZG0K.1` | mpox, authors 1251 | sW=cW 360 | sW 394 | sW=cW 390 | sW 450 | n/a |
| `PP_000QKSF.4` | cchf, authors 645 | sW=cW 360 | sW 394 | sW=cW 390 | sW 450 | n/a |
| `PP_007FP7U.1` | zika, totalSnps 100 | sW=cW 360 | sW 394 | sW=cW 390 | sW 450 | n/a |
| `PP_000WMMB.1` | mpox, deleted 1000 | sW=cW 360 | sW 395 | sW=cW 390 | sW 448 | n/a |
| `PP_001591C.1` | mpox, revised | sW=cW 360 | no menu | sW=cW 390 | no menu | n/a |
| `PP_0081VV4.3` | zika, 3 link menus | sW=cW 360 | sW 394 | sW=cW 390 | sW 449 | n/a |
| `PP_000T136.1` | mpox, stopCodons 10183 | sW=cW 360 | sW 394 | sW=cW 390 | sW 449 | 171 disclosures, sW=cW 360 and 390 at every step |
| `PP_000US1H.1` | mpox, frameShifts 6276 | sW=cW 360 | sW 393 | sW=cW 390 | sW 451 | 12 disclosures, sW=cW 360 and 390 |
| `PP_0083WS5.1` | mpox, rawReads 351 | sW=cW 360 | sW 395 | sW=cW 390 | sW 448 | 1 disclosure, sW=cW 360 and 390 |
| `PP_000RH5Q.1` | cchf, stopCodons_L 1560 | sW=cW 360 | sW 394 | sW=cW 390 | sW 449 | script error after load (see below) |
| `PP_003224H.1` | cchf, frameShifts_L 931 | sW=cW 360 | sW 394 | sW=cW 390 | sW 450 | n/a |
| `PP_0047VKG.1` | cchf, stopCodons_M 383 | sW=cW 360 | sW 394 | sW=cW 390 | sW 449 | n/a |
| `PP_007GH28.1` | zika, frameShifts 386 | sW=cW 360 | sW 395 | sW=cW 390 | sW 448 | n/a |
| `PP_000PTKP.5` | cchf, revoked note | sW=cW 360 | no menu | sW=cW 390 | no menu | n/a |
| `PP_0085BAK.1` | mpox, comment 610 | sW=cW 360 | no menu | sW=cW 390 | no menu | script error after load (see below) |

Expanded "Show more" sections: `PP_000T136.1` (10183-char token) at 360 and 390. Every step kept sW=cW. The token wraps (`overflow-wrap: break-word`), so it stays inside its 166px box (`wrapcheck.js`). `PP_000US1H.1` and `PP_0083WS5.1` stayed clean as well.

Script errors: `PP_000RH5Q.1` and `PP_0085BAK.1` failed in `showmore2.js` at the first in-page click. The "Show more" buttons changed after the first click, so the loop lost its indices. Their expanded state is not measured.

### Search table (zika, 10 long-value columns on)

- 276 truncated cells. At load, sW=cW at 360, 390 and 412.
- Corrected order (per `00-tooltip-scroll-zoom/repro.js`): scroll the table to its right end, then scroll back to the column with the long Authors cell (scrollLeft 619), tap the cell, then scroll to 0 with the tooltip open. Result is 11-B above.
- The rightmost columns (dates, groups) are not truncated. After scrolling to the far right, no truncated cell is in view. The Authors, Author affiliations and Submitting group cells sit left of the viewport at that point.

## Checked, no problem
- Load-time overflow on all 17 `/seq/` pages above, at 360 and 390 (sW=cW everywhere).
- Expanded "Show more" sections on `PP_000T136.1`, `PP_000US1H.1`, `PP_0083WS5.1`, at 360 and 390.
- Wrapping of the 10183-character token (inside a 166px box, `break-word`).
- Tooltip height: bounded by the 150-character cap, 70px at most, so it never runs off the bottom at 360, 390 or 412.

## Couldn't check
- Full mutation and insertion lists beyond the first "Show more" (`PP_000RH5Q.1`, `PP_0085BAK.1` errored).
- Revoked seq page notice: the revoked accession was not opened in a browser. The revised-record notice was not inspected in detail.
- Citation box and tabs on outlier pages.
- Real iOS/WebKit.
- Issue search for 11-A returned nothing. The query may be wrong; recheck before filing.

## Process note
The bulk metadata download was denied once by the permission classifier. The user then authorised downloads of zika, cchf and mpox. The download was redone at that point, from full TSVs, and the earlier probe-based numbers were replaced by the full-download numbers above.

Measurement issue in my tooling: `pgrep -f` used in Monitor tasks matched its own shell command and never returned. Those monitors ran until timeout. This is the self-match trap in AGENTS.md.

## Incidental findings
See `11-extreme-records-incidental.md`.
