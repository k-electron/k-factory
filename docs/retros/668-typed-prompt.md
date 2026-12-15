# Retro: ticket 668, a Prompt typed and unsent, seen from the Reading view (this PR)

**Went well**

- The outside review of the Storyboards (#280) found it from a step picture alone: Storyboard
  11's redirect read "Export to CSVStream the rows first".
- The fix reuses what Claude Code's hooks already count: a pane option notes the nudge count as a
  Prompt is typed, as the rate limit's stop already does (ticket 656), so it outlives a restart.

**Went badly**

- The first Green marked a Compose draft carried to the Terminal view too, which replaced the
  line that already said a typed line joins the message. A draft is the Owner's own text; only
  k-factory's Prompts are marked now.
- check:all found two more. The note ran to two lines on the phone, so the field's note room
  grew when the Host went away (a layout shift past 0.001); it is now one line like the others.
  And the test stand-in's `/transcript` lines didn't fire `UserPromptSubmit`, so a Prompt cleared
  by the harness stayed marked; a line the stand-in takes now fires it, as Claude Code's do.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: none from the smell baseline. One paste helper serves typing and sending.
- Spec: each grill answer holds; the issue's smallest fix is what was built.

**Findings that affect real use:** none to file. Clearing the input by hand in the Terminal view
leaves the line up until the next message; the cost is one blank line.

**Did the UX drift?** No: one more line in the place the field's other notes use.

**Did the docs drift?** The guide (Answer) and Storyboard 11 now say it. The branch and worktree
go with the merge.

**Change**

- None.
