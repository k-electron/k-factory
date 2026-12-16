# Retro: issue 749, one Move to and one way a section rises in the Idea sheet (this PR)

**Went well**

- Move to was built in three places (under the Routes, as its own section, inside the fields of
  a queued Idea), each with its own wrapper and rise. Now the Idea sheet works out once where it
  goes and builds one `MoveTo`; the slot only decides its wrapper.
- Every section rose through its own `rise` prop and a `Placed` helper. Now `SheetSection` draws
  the separator and the rise for all of them, so the parts inside take no motion props at all.
- The HoldWhileMoving context had one reader; it is a prop again.

**Went badly**

- Taking the rise off the parts left `className` and `style` props on SessionRow, OnGitHub,
  Progress and the first-Session row that nothing passed. Typecheck didn't flag them; a search
  for callers did. They are gone too.
- The first e2e run pointed at the wrong browser folder; the repo's own `.runtime` holds them.

**What review found:** the guards named in the issue pass unchanged: move-to, order, leads,
flair, motion and sheet-content-slides on the phone, storyboards 06 and 07, and the Move to unit
test (41 e2e and 6 unit). The rise now sits on a wrapper inside each section rather than its
root; the flair spec's 40 ms stagger and count of rising sections still pass.

**Findings that affect real use:** none; the sheet draws and moves as before.

**Did the UX drift?** No; same order, same motion (ADR 0029).

**Did the docs drift?** No doc named these props. The branch and worktree go with the merge.

**Change**

- None.

**Found on GitHub CI:** each section's rise now runs on a wrapper around it, not on the section
itself, and the Up from a Session check watched for a rise inside `section[aria-label="Session"]`,
so it waited forever. It now watches the Session section's place in the sheet
(`[data-glide="session"]`), the same rise. The blast-radius plan hadn't picked that spec, so this
time every sheet spec ran locally before the push (71 passed).
