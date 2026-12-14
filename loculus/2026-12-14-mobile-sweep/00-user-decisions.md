# User decisions during the sweep (input for the synthesis second pass)

- **Row tap opens a new tab on phones (Table.tsx:236-245, `screen.width <= 1024`) is intended.** The preview modal doesn't work well on mobile, so phones go to the detail page instead. Not a bug: drop it from the ranked findings. Optional design note only: navigating in the same tab (and letting users long-press to open a new tab) would follow common web guidance better than forcing `window.open`. Tablet behaviour (iPad portrait → new tab, landscape 1180px → preview) follows from the same width rule.
- **Full metadata downloads for zika, cchf and mpox are in scope.** The classifier refusal agent 11 hit was a false positive.
- **Mobile coverage should be thin.** Readers matter, not submitters; mobile tests needn't mirror desktop depth.
