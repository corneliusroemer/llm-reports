# 05 nav and pages: incidental findings (not mobile-specific)

Script that drove these: `05-nav-and-pages/nav-interact.js`, `05-nav-and-pages/login-probe2.js` (code reading in `/home/user/loculus/website/src`).

| id | severity | page / file:line | evidence | symptom and root cause | suggested fix | issue |
|---|---|---|---|---|---|---|
| I1 | low | `website/src/components/Navigation/SandwichMenu.tsx:47` (closed panel), `:53` | Closed panel is `fixed ... translate-x-full` with no `invisible`, `inert` or `aria-hidden`. Its links (Organisms, Docs, Login, etc.) stay in the DOM and tab order while the menu is closed. Found by reading the code, not by a keyboard test. | Keyboard and screen-reader users can reach links inside a closed off-canvas menu. | Add `invisible` (or `inert`/`aria-hidden`) when `!isOpen`, with a visibility transition. | new (not searched) |
| I2 | low | `website/src/components/Navigation/OrganismSubmenu.astro` ~line 83 | On viewports where `#organism-menu` is hidden (mobile), the ⇄ "Switch organism" button dispatches `open-sandwich-menu`, which opens the main menu, not an organism list. Code reading only, not tested live on an organism page. | Behaviour is intentional-looking, but the title "Switch organism" and the opened menu do not obviously match on mobile. | Check intent; either label it or open the organism list. | new |
| I3 | low | `pathoplexus.org/auth/login` (Keycloak theme, `keycloak/keycloakify/src/login/Template.tsx:176-177`) | Non-mobile check not done. The sign-up info area (`#kc-info`, `#kc-info-wrapper`) is 20px wider than the viewport on both sides (left -20, right +20). This is a horizontal-overflow bug, so it is also reported as a mobile finding (F1 in the main report). | Wrong width/margin in the login-pf base CSS, which the repo does not contain. | Set `width:100%` / `margin:0` on `.kcSignUpClass` or override in the Keycloakify theme. | new |

## Notes
- Existing issues checked by search: #7129 (sandwich menu eagerly loads organism images, closed) and #1210 (mobile organism display, closed) are related but not the same bugs. No issue found for accession-input zoom, login overflow, or the metadata-format select overflow.
