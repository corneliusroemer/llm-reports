# Skill suggestion: mobile UI audit for Loculus/Pathoplexus

- **Name:** `loculus-mobile-ui-audit`
- **Trigger:** a request to check mobile/phone/touch behaviour of the Loculus or Pathoplexus website: tap targets, iOS focus zoom, horizontal overflow, viewport meta, or a page that zooms out on a phone.
- **Content:**
  1. Run the audit against pathoplexus.org (read-only):
     `cd <workdir> && node mobile-ui-checks.js --device iphone13 --out data/iphone13-static.json / /zika /zika/search` (add `--open-search` for search pages).
  2. Roll up: `node aggregate.js data` lists fields under 16px, small targets per component, near/overlap pairs.
  3. Find the source: grep `text-sm` on `<input>`/`<select>`/`<textarea>` in `website/src/components`. Tailwind `text-sm` = 14px, and `@tailwindcss/forms` 16px is overridden by it.
  4. Verify the search form opened by checking the `translate-y-0` class on the panel. Closed panels use `translate-y-full`, so `checkVisibility` still counts them.
- **Scripts to ship:** `mobile-ui-checks.js`, `aggregate.js`.
- **Gotchas:** no WebKit installed, so iOS focus zoom cannot be observed. Use Chromium device profiles and the 16px rule. Table rows dominate raw counts; aggregate by component.
