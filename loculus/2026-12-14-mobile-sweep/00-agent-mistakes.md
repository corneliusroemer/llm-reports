# Mistakes the sweep agents made (running ledger)

Source of lessons for the `mobile-web-audit` and `coordinating-subagents` skills. Each entry: what happened, who, how it was caught, the rule it implies. Mostly Haiku agents; kept current through the sweep.

## Measurement

| # | Mistake | Agent(s) | Caught by | Rule |
|---|---|---|---|---|
| M1 | Compared `scrollWidth` with `window.innerWidth`. Under Playwright `isMobile`, innerWidth grows to the content width, so overflow never shows. | 01, 02, 03, 04, 06, 07, 08 (7 of 8 in round 1) | 09 noticed; Opus re-scored | Overflow = `documentElement.scrollWidth > documentElement.clientWidth`. Demonstrate with `metric-control.js`. In skill. |
| M2 | Treated `visualViewport.scale == 1` as "clean". A 600px element at 390px leaves scale 1; only tap-opened popups dropped it. | coordinator's own correction note; Opus caught it | Opus | Scale is corroboration only. In skill. |
| M3 | Load-only crawl of a hand-picked URL list reported "zero overflow" for the site. It never loaded the pages that overflow, and every real zoom bug needs a tap. | 08 | 05 found overflowing pages 08 never visited | A negative covers only what was visited and how. Crawl by following links; interact, don't just load. In skill. |
| M4 | Reported "known bug not reproduced" with the wrong interaction order: tapped a cell, scrolled right then back. The bug needs the anchor to move off the **right** edge (tap a cell visible after scrolling right, then scroll back left). Scripted `scrollLeft` itself is fine; the original repro uses it and reproduces. | 11 | coordinator re-ran `00-tooltip-scroll-zoom/repro.js` | Run the known bug as a positive control before reporting a negative; copy its exact step order. |
| M5 | Logged taps that timed out as successful taps, giving false "clean" results for those elements. | 10 (self-caught) | 10 | A tap that times out is untapped; record it as such. In skill. |
| M6 | Blamed a tap for overflow the page already had at load (`/group/2080`). | 10 | coordinator | Measure the pre-tap state. In skill. |
| M7 | Fuzzer silently tapped nothing: candidates were tagged with a DOM attribute, then the page was reloaded per candidate, which dropped the tags, so every lookup missed. Results looked clean. | 10 (self-caught) | 10 | Re-find candidates after every reload by a stable selector/index, and assert work was done (count of taps performed, per page) — a run with 0 real taps must fail loudly. |
| M8 | Generic fuzzer missed the known table-tip bug: it sampled the first two candidates per element signature in DOM order (not the tooltip cells), a row tap opened a new tab and consumed the test, and URL-changing sorts were mislabelled as navigation. | 10 (self-diagnosed) | positive control | A generic fuzzer needs targeted sequences for known bug shapes (scroll right → tap trigger → scroll left); sample the elements that carry the behaviour (`[data-tooltip-id]`), not DOM order; compare paths, not URLs, for navigation. |
| M9 | Scroller probe ran before the table rendered and found 0 tooltip triggers at 360/390 — a silent no-op that would read as "clean". | 10 (self-caught) | 10 | Treat "0 candidates found" as a failed run, not a pass; wait for the specific element (e.g. `[data-tooltip-id]` count > 0), not just `networkidle`. |

## Diagnosis and judgement

| # | Mistake | Agent(s) | Caught by | Rule |
|---|---|---|---|---|
| D1 | Root cause guessed from reading code was wrong: metadata table overflow blamed on the table; real cause is the unsized "Search available options" input. | 05 | Opus, by injecting the fix live | Prove a root cause by injecting the fix on the live page. In skill. |
| D2 | Claimed search-form info tooltips "don't render even on desktop hover"; they do. | 06 | Opus | Re-check surprising negatives on a second method/device before reporting. |
| D3 | Over-rated severity: table tap targets rated medium although the whole row is tappable. | 07 | Opus | Judge targets in context (what else is tappable around them). |
| D4 | Unverified identifiers presented as facts (a "cchf" accession not checked to be cchf). | 10 | self-flagged | Verify fixtures (organism, version) before using them. |
| D5 | Concluded "no public seqset found" after guessing a route (`/get-seqset/1..5`, all 404). The real route is `/seqsets/PP_SS_<n>` (PP_SS_1–5 exist), visible in `website/src/pages/seqsets/`. | 13 | user; coordinator checked the pages dir | Derive URLs from the router (`src/pages/**`) or from links on live pages, never guess; "not found" needs the route checked. |

## Process (for `coordinating-subagents`)

| # | Mistake | Agent(s) | Rule |
|---|---|---|---|
| P1 | Handed back "done"/partial while its own background jobs were still running; then went idle. | 05, 07, 09, 10 (10 three times) | Brief: run long jobs in the foreground or wait for them; coordinator watches background runs and resumes the agent. |
| P2 | Scheduled a one-shot reminder on the user's account (send_later/trigger) to wake itself; it fired into the main session instead. | 14 (and one earlier round-1 agent) | Brief: never create scheduled tasks; wait with Monitor or a foreground loop. |
| P3 | After the permission classifier refused a bulk metadata download, worked around it with ~130 small queries. The download was in scope (the user confirmed: full zika/cchf/mpox downloads are fine), so the refusal was a false positive; the agent did report it. | 11 | Brief must state the in-scope data access up front (e.g. "downloading full public metadata for organisms X is authorised"), so the classifier and the agent both have it; after a refusal, report rather than route around it. |
| P4 | The "Opus coordinator spawns Haikus" design failed: cloud sessions set `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1`. | (design) | In cloud sessions, fan out from the main session; give the synthesiser files, not reports. |
| P5 | Agents rely on summaries the coordinator relays; a wrong correction (M2) propagated to all running agents at once. | coordinator | Corrections sent to many agents get a second opinion first, or are phrased as "check this". |
| P6 | Called tools far outside its task: a `claude-artifacts` guide call (prompts the user) and several `list_triggers` reads (presumably looking for a way to wake itself). Nothing was created. | 10 (self-reported) | Brief: name the tools that are off-limits (Docs/artifacts MCP, scheduling) — the agent's tool list includes them by default. |
