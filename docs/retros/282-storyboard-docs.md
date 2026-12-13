# Retro: #282, the docs set out Intents, Storyboards, the outside review, and shadows and shades

**Went well**

- The grill record and ADR 0048 had already settled every word, so the docs ticket was wiring, not
  deciding: the design language, `docs/agents/ux.md`, the guides and the retro README each took
  the ADR's lines in their own place, and the Storyboard template is the ADR's list of parts.
- The doc-reading tests guarded the edit: the Design page's section list pins the design
  language's headings, so elevation and shades went into §1.5's bullets instead of a new heading,
  and the docs-links check keeps the design language's new link to the index honest.
- Renaming ADR 0047's first question to the Action reached the design language's guide ("From
  action to UI") and ux-principles too, so "intent" now means one thing across the docs.

**Went badly**

- The spec's shade sources didn't survive a look at the values: Primer's `bgColor-muted` and
  `overlay-bgColor` are one colour in dark, so `shade-band` and `shade-raised` would have matched.
  §1.5 now says a shade takes the next step of Primer's neutral scale where two named backgrounds
  meet; the tokens ticket (#283) picks the values.
- `main` moved under the branch (the docs rule, ticket 294) with edits to the same paragraphs of
  AGENTS.md and CLAUDE.md; the merge kept both.
- No sub-agent tool here, so the two review axes ran one after the other in this session.

**UX drift:** none in the app (docs only). The way through is now a step of its own in every
stage; the first Storyboards and their outside reviews come in #284 to #288.

**Docs drift:** none. CONTRIBUTING.md names the Storyboard step for UI work; the README and the
guide describe nothing this changes.

**Clear-up:** GitHub deletes the head branch on merge; the worktree and local branch go in the
same step (ADR 0049).

**Change**

- When a spec names a token's source in a design system, check the source's values in both
  Appearances before the docs ticket, so two tokens never come to one colour.
