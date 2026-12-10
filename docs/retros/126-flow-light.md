# Retro: #126, Flow lines in light (PR #137)

**Went well**

- The contrast test turned colour picking into a check: each Flow line and marker is measured against every surface it's drawn on, in both Appearances.

**Went badly**

- The first Green tuned only the Flows that failed and missed two the ticket named; the first test also passed a colour outside sRGB and skipped the surfaces a dragged chip or a lit stop sits on. The Spec review caught all three.

**Change**

- List every surface a colour is drawn on, from the components, before writing a contrast test.

This retro is in #141's PR, the first one after the merges it covers.
