# Retro: #123, Primer colours and Geist, following the Device (PR #132)

**Went well**

- Setting the Appearance in a script in `index.html`'s head, before anything draws, meant the e2e could check the first frame, and no page flashes the other scheme.
- Driving the phone's colour scheme from Playwright's `emulateMedia` gave the "follows the phone live" check without any fake clock.

**Went badly**

- The first version said "mode" throughout, though the glossary already said to avoid it; the Standards review caught it, and the rename to Appearance touched a module, a test and an ADR.
- e2e callbacks that named DOM types broke the typecheck in the red commit, because e2e has no DOM lib; string evaluates fixed it in green.

**Change**

- Look up the glossary's word before naming a new module, and write e2e page scripts as strings from the start.

This retro is in #126's PR, the next one after the merge it is about.
