# Retro: ticket 191, sheets and dialogs stay whole (this PR)

**Went well**

- Three phone e2e tests measure the sheet on every animation frame: its height and content
  through Close, its top edge through Recover and back, and its top edge when a Move fails. The
  first two failed before the change, naming the frame where the sheet emptied or jumped.
- The fix is two small parts. On a phone, AppSheet opens every sheet at one height, 92dvh, and
  scrolls inside, so the Idea sheet, the Stage editor and Workspace settings all keep their top
  edge. The Idea sheet keeps the Idea it last showed, its pane too, until it has slid away.

**Went badly**

- The error test passed before the change: a failure is a Callout floating over the sheet
  (ticket 205), so it never moved the top edge. It stays as a guard, and the PR says so.
- The full run's one failure was the Recover docs screenshot, which shows the taller sheet; it
  was made again.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: see the PR's Review section.
- Spec: the Finish dialog already kept its question while closing (its state is never cleared
  on close), and errors already fade in as Callouts, so neither needed a change.

**UX drift:** one call. One fixed height on a phone, not several detents: every sheet here is
long enough to fill most of the screen, and one height is the simplest way to keep the top edge
still.

**Way through:** no step changes. The Storyboard walks of 8, 9 and 12 no longer stop for this
ticket; each still stops for another open gap (255, 366, 362), which their notes now name.

**Did the docs drift?** The Storyboards' gap rows for this ticket are gone, the walk notes name
the gaps they still wait on, and the Recover screenshot was made again.

**Change**

- When a ticket's acceptance test passes before the change, say why in the PR and keep it as a
  guard, rather than hunting for a failure to justify it.
