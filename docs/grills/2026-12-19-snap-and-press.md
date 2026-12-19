# Grill: small overlays snap, and a press moves rather than shrinks (ticket 849)

19 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from ticket
849 and its parent 828, PRINCIPLES.md (9, 27), UX principle 21, design language 1.5 (Lift and
press), 1.6 and 3.12, ADRs 0029, 0046 and 0070, the retro of ticket 829, and the code on `main`
(`index.css`'s motion tokens and overlay block, `motion.ts`, `designLanguage.ts`, `decoration.ts`,
the registry's Select, DropdownMenu, Popover and Combobox, `IdeaChip`, `FlowTabs`, `SessionMore`,
`HomePage`, `DesignFoundations`) and `test/motion.test.ts`. The agent's calls are marked
**(call)**.

## The Owner's asks, summarized

Keep the codebase very tight and don't over-engineer. Transitions and movement are always
smooth. Learn the pattern, not the values: each job has its own step. Keep k-factory's own
reduced-motion handling. Mobile web first.

## What is there today

- Four tokens (ticket 829): `open` 300 ms, `close` 200 ms, `hover` 100 ms, `reveal` 450 ms.
  `index.css` times the registry's overlays by `data-slot`: the Sheet, Dialog and Alert Dialog,
  and the Select's list, menus and the Popover, all at `open` and `close`. The Combobox's list
  (Base UI, which marks `data-open` and `data-closed`, not `data-state`) isn't in that block, so
  it runs at tw-animate's own 150 ms on `ease`.
- Every small overlay's registry classes already fade and zoom from 95%, with a 2-step slide
  from the side it opens on.
- `decor-press` scales to 98% at `hover` under a coarse pointer, while `:active` or
  `data-decor-pressed`; under reduced motion it is the `accent` colour instead. It sits on Idea
  chips, Home's tiles and Workspace cards, Home's Add Idea, and two menu triggers: the Flow
  tabs' More Flows and the Session's More. A mouse never presses: the lift is its answer
  (`chip-flair.spec.ts` holds it).
- A chip picked up from a press starts its lift from the pressed scale (`IdeaChip`, ticket 242).

## Questions and answers

1. **What is `snap`?** **(call)** 150 ms in on Primer's enter curve, 100 ms out on Primer's
   exit curve: an exit shorter than its entrance, as rule 2 asks of every pair. Three custom
   properties: `--motion-snap-duration`, `--motion-snap-easing` (the `open` curve, so a script
   reading `motionToken("snap")` gets a real curve) and `--motion-snap-out-duration`. No new
   curve: the step is the job's length, not its shape.
2. **Which parts take it?** The Select's list, the DropdownMenu and its sub-menu, the Popover
   (so the Callout and the Meter's popover with it) and the Combobox's list, which joins the
   block on `data-open` and `data-closed`. The Sheet, Drawer, Dialog and Alert Dialog keep
   `open` and `close`; the view switch, a page change and a glide keep theirs. `hover` stays a
   control's own state and `reveal` decoration rising into place. No Tooltip exists.
3. **The fade and zoom?** **(call)** Kept as the registry has them, and with them the 2-step
   slide from the anchor's side: it ties the list to its trigger, and dropping it would touch
   five registry files for nothing a phone shows in 150 ms.
4. **Reduced motion?** **(call)** As today a small overlay only fades (the zoom and slide go via
   the `animate-in` and `animate-out` rules), at `snap` rather than `close`: under reduced motion
   `open` lengthens to `close`, but snap is already short, and slowing a menu under reduced
   motion would make it slower than without. Nothing goes to zero. One fix comes with it: a
   closing Combobox list matched the reduced fade-in rule, since Base UI marks `data-closed`
   rather than `data-state="closed"`, so it faded in again as it left. Both selectors take
   `[data-closed]` too.
5. **What does a press do?** A 1 px shift down (`translate: 0 1px`) at `hover`, never a scale.
   Under reduced motion it stays a colour change at `hover`, as today (rule 14).
6. **Where does a press apply?** **(call)** Where `decor-press` applies today: a coarse pointer,
   from the first touch. A mouse keeps the lift (1 px up at `close` with its glow) and doesn't
   press, or a lifted card would travel 2 px on a click; a click's answer under a mouse is the
   lift and `pressable`'s colour. The registry's Button gains no press of its own: the ticket
   keeps to the press utility, and 840's colour already answers every pressable row and control.
7. **Menu triggers?** They drop `decor-press`: More Flows and the Session's More, since the menu
   they open is the answer. Home's Add Idea opens the capture sheet, not a menu, and keeps it.
8. **The chip's pick-up?** It started from the pressed scale; the press is now a translate that
   the chip's measured box already holds, so the lift starts at scale 1 and the two lines that
   read the scale go.

## Plan

- **Depends on** 829 (the tokens) and 840 (`pressable`). Touches `index.css` alongside 854 to
  856, which land in the same PR.
- **Files:** `web/src/index.css` (the token, the overlay blocks, the press, the reduced
  selectors), `designLanguage.ts` (`MOTION_TOKENS`, `motionProperties`, `MOTION_USES`),
  `DesignFoundations.tsx` (the specimen plays snap), `FlowTabs.tsx`, `SessionMore.tsx`,
  `IdeaChip.tsx`.
- **Red tests first:**
  - `test/motion.test.ts`: `:root` defines snap at 150 ms in and 100 ms out; the small overlays'
    slots are timed by snap and the sheet, dialog and alert dialog's by open and close; the press
    sets a 1 px `translate` and no `scale`; no menu trigger in `web/src` carries `decor-press`.
  - `e2e/motion-phone.spec.ts`: a DropdownMenu, a Select and a Popover on the Design page open at
    `snap` and close at its out step, on Primer's curves.
- **GLOSSARY:** no new term.
- **ADR:** one line in ADR 0070: five tokens, `snap` for small anchored overlays; a press is a
  1 px shift down at `hover`, never a scale, and menu triggers don't press.
- **Docs:** design language 1.5 (Lift and press, One hover), 1.6 (the table, rules 2 and 8), 3.12
  (`decor-press`); the Design page's 1.6 specimen and its note; `test/design-specimen.test.ts`
  checks the new properties are defined.
- **Net lines:** about +20 / −15 in product code; no picture changes at rest.

Flagged: nothing monumental. Worth a later look, not filed: whether every Button should press
1 px under a finger (the ticket's wording reaches that far; its scope doesn't).
