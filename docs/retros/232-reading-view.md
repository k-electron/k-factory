# Retro: spec #232, the Reading view follows and reads like a conversation (this PR)

**Went well**

- The follow arithmetic went into a DOM-free module (`follow.ts`) first, so Go to latest's showing, its glide or cross-fade, and the closing fold's glide down were each a few lines and a vitest case rather than a new branch in the hook.
- The records landed first (ADR 0045, the glossary, design language 3.2 and 3.8), so tickets 234 to 237 built from the same words and none of them argued placement or copy again.
- The motion helpers (`recordMotion`, `shiftDuring`) caught what eyes would miss: a glide starting further below than the content grew, and a layout shift as the note came and went.

**Went badly**

- Ticket 237's rise (each item comes up 8 px) and ticket 234's place-keeping were built in parallel and only met at the merge: a place taken mid-rise moved what the Owner reads by what was left of the rise. An existing test caught it about one run in three, by timing; a fix track made it red every run and kept the place where items are laid out.
- Ticket 236 found that a fold's items, written as `*:animate-in` by their turn, slid in again under reduced motion each time the fold opened; the reduced-motion rule in `index.css` had to learn the parent-written form.
- The review found the spec's line about what only an iPhone shows left out of the motion audit, Go to latest's place (12 px in, above the note) never measured, and the note's size copied in three files.

**UX drift:** none left. The UI choice check (ADR 0047) came after the grill, so it ran at review: Go to latest is one action on the view, an outline Button beside the one default (Send); folds are Collapsibles, one per item. Nothing on the view was chosen from what was on screen.

**Change**

- When two tickets of one spec both animate or move the same items, the second to start runs the first's e2e before it reports done, not only its own.
- A spec line that sends work outside the code (a research list, a checklist) becomes a ticket's acceptance criterion, so it can't be left to the end.
