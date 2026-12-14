# Retro: ticket 257, the Idea sheet has one primary action, and opening a Session by hand folds away (this PR)

**Went well**

- #354 and #454 had already put the Session row first with the default by the Session's state,
  so this ticket came down to the manual open: one `deviceValue`, a Collapsible, and its Start
  Session made outline. The grill's nine questions were answered from the Storyboards, not
  guessed.
- Storyboard 11's step 3 gap (Carry on on a Closed Session's row) fell inside the same row, so it
  went in here too, with `useCarryOnClosed`, which Recover and the Session page already used.

**Went badly**

- Four older specs walked the manual open as an always-open form and broke on the fold. Each now
  opens the fold first, or moves its Idea to a Stage so Recover shows, which is what the Owner
  would do.
- The first Closed-row Carry on reused the Session page's "take its place in history", so Back
  skipped the sheet. A second Red caught it; the hook now takes `inPlace`, false from the sheet.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: Progress's fold trigger and the new one were the same 200-character class list, so
  both now use `FoldTrigger`. The fold is remembered with `deviceValue` (§3.9), and it shows and
  hides without moving anything above it.
- Spec: one default Button with the turn handed back, while Claude Code works and while it waits
  (#354's specs); the policy and Start Session hidden until the fold opens, and opening by hand
  still works with Fresh and Continue; no Recover on a queued Idea that never had a Session. The
  issue's Dialog option was not taken: the grill chose the fold, since a Dialog over a sheet is
  a second layer for a rare job.

**Findings that affect real use:** none new.
