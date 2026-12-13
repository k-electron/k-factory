# Retro: #438, Start's Flow picker is a Combobox (this PR)

A direct ticket from the ux-audit burn-down. It had been skipped because shadcn's Radix Combobox
needs `cmdk`; PR #485 brought `@base-ui/react` for the Drawer with the Owner's approval, and
shadcn's Base UI Combobox needs nothing more, as ADR 0055 foresaw.

**Went well**

- Base UI's Combobox already does what the design language asks of the filter: opened by touch
  it focuses the list, not the filter, so a phone's keyboard stays down; opened by mouse or keys
  it focuses the filter. Nothing hand-built.
- The neighbour run caught the one real problem before review: on a wide screen the Base UI list,
  drawn on the body, sat outside the Radix Sheet's focus trap and pointer lock, so a click on a
  Flow did nothing (`drag.spec.ts`, desktop).

**Went badly**

- The first Red asked for the filter as a textbox; Base UI gives it the `combobox` role, as the
  ARIA pattern says. And the filter was first named "Filter the Flows", which a query for the
  picker named "Flow" also matched while the list was still closing: GitHub's loaded runner
  failed `a failed start says why at Start` on it. The filter is now named "Filter", as the
  app's other filters are. Repeated runs also showed the 44 px check reading 43.99998 px while
  the Drawer was still sliding up; it now polls until the sheet settles, as its neighbours do.
- Two primitive libraries in one sheet need each other's rules: Escape on a wide screen closed
  the whole Sheet with the list open until the Sheet learnt to leave Escape to an open list.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: nothing hard. Fixed: a doc comment's wrapping. Kept: `items={[...flows]}` copies a
  short list each render, since Base UI's `items` takes no readonly array.
- Spec: issue 438's checks hold (Flow on Grill and `Start Grill`, all eight Flows with no
  keyboard, typing filters, Diagnose makes `Start Diagnose`, Storyboard 7's walk at its budget).
  Not creep, needed for the Combobox to work in a sheet: drawing its list inside the wide
  screen's Sheet and leaving Escape to it (`combobox-in-sheet.spec.ts`, both form factors).

**UX drift:** none. The design language's Combobox row named "Popover, Command" (shadcn's Radix
build); it now names Base UI's, whose filter lives inside its own list.

**Way through:** Storyboard 7, steps 2 and 3: the as-built column now matches the as-designed
one, and its gap row is gone. No tap added.

**Did the docs drift?** Design language §2.1 and §2.3, Storyboard 7, CONTRIBUTING (the Combobox
is copied from `base-nova` like the Drawer) and ADR 0055's consequences change here. The guide's
start page names no Select, and its screenshot matched after `pnpm docs:screenshots`. The branch
and worktree go with the merge.

**Change**

- When a component from one primitive library opens inside another's modal layer, run its specs
  on both form factors before Green: the phone's Drawer and the wide screen's Sheet are different
  libraries here.
