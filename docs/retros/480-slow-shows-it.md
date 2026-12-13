# Retro: issue 480, what is slow shows it after a second and not before (this PR)

A ticket of #183, grilled with #182 in `docs/grills/2026-12-13-colour-and-components.md`, after
#478 changed the Reading view's notices and loading branch.

**Went well**

- One `busy` prop on `HostButton` and `HostDialogAction` replaced about twenty
  `disabled={x.busy}`: each busy control is now off at once, says `aria-busy`, and after a second
  shows a Spinner just before its words. The words stay, as the Spinner stands outside their
  flow, so the e2e checks that neither the button's box nor its words' box moves.
- Delete Workspace's confirmation became a `HostDialogAction`, as #477's review left for this
  ticket, so both Deletes now wait for the Host and spin the same way.

**Went badly**

- The first run measured the confirmation's button while the dialog was still rising into place,
  so its box "moved" with nothing spinning. The test now waits for the dialog's animations to
  finish before it measures.
- An Idea's Routes share one request state, so every Route would have spun at once. Each control
  of `useFailureAt` now has its own `busy`; the others stay off without spinning.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: Send, whose "Waits for the Host" line sits beside it, kept no room for a Spinner, so
  one would have stood outside its box. A text button with its line beside it is now at least
  96 px wide. The board's Add Idea icon button was busy without saying so; it now spins too.
- Spec: every criterion met. The Design page's busy specimen showed "Saving" with a Spinner, its
  words changed; it now shows Save kept, with the Spinner before it.

**UX drift:** none left; design language §3.4 now says how a busy control shows it, and that a
wait whose layout is known gets a Skeleton.

**Way through:** no tap budget moves. Storyboard 2's Loading row is now as built.

**Did the docs drift?** Design language §3.4 and Storyboard 2 change here; the docs screenshots
that show Send are remade. The branch and worktree go with the merge.

**Change**

- When a request state is shared by several controls, give each control its own busy before
  showing progress on it.
