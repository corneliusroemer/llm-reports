# Skill suggestion: measuring mobile overflow on Loculus / Pathoplexus pages

**Name:** `loculus-mobile-overflow-check` (or a section of the existing `pathoplexus-lapis` skill for the group-ID recipe).

**When it should trigger:** checking a Loculus/Pathoplexus page for mobile layout bugs, measuring overflow or zoom-out at 360/390/412px, enumerating groups or organisms for coverage.

**Content (runnable):**

1. Enumerate groups (read-only, no login):
   ```sh
   for o in $(curl -s https://pathoplexus.org/loculus-info | python3 -c "import sys,json;print(' '.join(json.load(sys.stdin)['organisms']))"); do
     curl -s "https://lapis.pathoplexus.org/$o/sample/aggregated?fields=groupId,groupName" -o "agg-$o.json"
   done
   ```
   Group details are public: `curl -s https://backend.pathoplexus.org/groups/<id>` (not `/groups/<id>/details`, which 401s).

2. Measure overflow. Use `documentElement.scrollWidth` against `documentElement.clientWidth` (or the nominal device width). Do NOT use `innerWidth`: under `isMobile` emulation it grows to the content width and hides the overflow. `visualViewport.scale < 1` is corroboration only.

3. Chart check: a chart card wider than its container is a shrink-to-fit deadlock (`mx-auto` in a `flex-col`, canvas sized by Chart.js default 300px). Check `canvas.getBoundingClientRect().width` at 360, 740 and 1280px. If it is constant, the chart is not responsive. Fix candidate: `width:100%` on the card.

**Scripts to ship:** `13-groups-and-charts/measure.js` (load/scroll/tap/rotate at three widths), `13-groups-and-charts/probe-group.js` (culprit scan with clientWidth, chart card width at six sizes), `13-groups-and-charts/fix-hypothesis.js` (inject a CSS fix in-page to test it without a deploy).

**Gotchas:**
- Playwright `isMobile` hides overflow in `innerWidth` (see above).
- iPhone 13 device descriptor defaults to WebKit; WebKit is not installed here, so run it on Chromium and say so.
- `/seqsets` listing needs login; seqset pages need a public seqset ID, none found on pathoplexus.org.
