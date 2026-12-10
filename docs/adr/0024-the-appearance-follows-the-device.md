# 24. The Appearance follows the Device

k-factory was dark only, a choice taken from k-bench. The Owner asked for Primer's colours with Geist, and for both light and dark modes (#122). Which one a Device shows, and when it changes, is the decision here.

## Decision

- A Device shows its own colour scheme by default and follows it while a page is open, so a phone that switches at sunset switches k-factory too.
- The Owner can choose light or dark on a Device instead. The choice is kept in that Device's storage and never reaches the Host, so a phone and a laptop can differ.
- A small inline script in the page's head applies the Appearance, with the browser's bar colour, before anything draws. It repeats Primer's two page backgrounds from the stylesheet, because the stylesheet hasn't loaded at that point.

## Considered Options

- **Dark only, as before.** The Owner asked for both.
- **A choice kept on the Host.** One choice for every Device, but the Owner reads on a phone at night and a laptop by day.
- **No inline script.** Simpler, but the first frame shows light on a dark phone until the app's script runs: a flash at night.

## Consequences

- The Flow line colours were first tuned for dark; since #126 light has its own, darker value for each, inside sRGB, held to WCAG contrast by `test/contrast.test.ts`. The terminal takes Primer's light or dark palette since #125.
- What draws its own colours (the terminal) listens for the colour scheme changing on `window`; everything else follows the shadcn tokens by itself.
- If Primer's page background changes in `web/src/index.css`, the inline script in `web/index.html` changes with it; the appearance e2e checks the first frame against Primer's values.
