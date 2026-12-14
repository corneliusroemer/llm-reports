# Skill suggestion: extend `mobile-web-audit` (not a new skill)

The existing skill at `claude-config/skills/mobile-web-audit/SKILL.md` already covers the clientWidth metric and CDP touch drag. Round-2 agent 14 found four things it lacks. Put them in that skill, not a new one.

1. **Tablet row-tap matrix.** Test tap behaviour across `screen.width` values, not just the phone UA. Override `screen.width` with `Object.defineProperty(screen,'width',...)` in `addInitScript` (lib.js `open()` shows it). A desktop window is 1920 (monitor), not the window width. iPad portrait gives a new tab; iPad landscape (screen.width 1180) gives the preview dialog. Script: `14-viewport-edge-cases/interact2.js` (`desktopRow`) and `layout.js` (`tablets`).

2. **Virtual keyboard simulation.** Focus the field with `tap()`, then `page.setViewportSize({height: height/2})`. Then check `rect.bottom <= innerHeight` and `elementFromPoint(centre) === field`. Caveat: Chromium resizes the layout viewport (Android-like). iOS overlays the keyboard instead, so the test does not cover iOS. Script: `interact2.js` (`keyboard`). The header accession input is hidden at 390, so test a field inside the off-canvas panel.

3. **Large-text approximation.** Set `document.documentElement.style.fontSize='20px'` (Tailwind rem-based sizes scale; px-based ones do not). For a 200% zoom, use a viewport of half the device width (390 -> 195), and say that 195 is below the 320 reflow target. Script: `layout.js` (`textZoom`).

4. **Read the metric in the right order.** Clean is `scrollWidth <= clientWidth` only. Record `scale` and never use it to call a page clean (a 600px element at 390 keeps scale 1). Scripts: `lib.js` `state()`.

Shipping: the scripts `14-viewport-edge-cases/lib.js`, `layout.js`, `interact.js` and `interact2.js` should be added to `claude-config/skills/mobile-web-audit/scripts/` (the existing skill's `lib.js` already has the clientWidth metric; merge rather than duplicate).
