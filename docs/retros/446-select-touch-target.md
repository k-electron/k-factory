# Retro: issue 446, Select triggers meant to be 44 px on touch were 36 px (this PR)

**Went well**

- Triaged here from `needs-triage`: a direct bug, the cause plain on main. shadcn's
  `SelectTrigger` sets `data-[size=default]:h-9`, whose attribute selector outranks a bare
  `pointer-coarse:h-11`; Capture's Workspace Select (ticket 432) had already found the variant
  that holds, `pointer-coarse:data-[size=default]:h-11`.
- One phone spec measures all three triggers, and went red at 36 px for each before the change.

**Went badly**

- The issue named two triggers; a search for the same class found a third, the Design page's
  "Every drag has a tap" sample. A class that silently loses to a component's own variant is
  only found by measuring.
- The guide's idea-start picture changed with the Flow picker's height, caught by the docs
  screenshot spec before the push and made again with `pnpm docs:screenshots`.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no hard violations; §1.4's Target is met on a coarse pointer and the fine pointer
  keeps 36 px. Judgement call left: the same long class now sits on four triggers (Duplicated
  Code); a shared constant, or the touch height in `components/ui/select.tsx`, is the cure, and
  the second would change every Select at once, so it is left to its own ticket (noted on #446).
- Spec: both named triggers and the third are measured on a phone. Selects that never asked for
  the touch target (the Idea sheet's Stage picker, Routes, Launch options) are out of scope and
  noted on the issue.

**UX drift:** a size rule the docs held and three triggers missed, held now by the e2e.

**Way through:** no change; Storyboard 7's walk passes.

**Did the docs drift?** Only the guide's idea-start picture, made again here. The branch and
worktree go with the merge.

**Change**

- When a fix is "the same class in N places", search for the broken class itself, not only the
  places the issue names.
