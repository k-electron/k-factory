# UX at every step

How the skills build UX in from the start (ADR 0030). The rules are in `docs/ux-principles.md`
(the philosophy, numbered principles) and `docs/design-language.md` (tokens, which shadcn
component for which job, patterns, motion and voice). Read both before any step below that
touches the UI.

## Grill (`/grill-with-docs`)

Settle UX intent before mechanism. For each thing the Owner will see or do, record in the
grill's notes:

- **Job:** what the Owner is trying to get done.
- **Frequency:** how often it comes up (many times a day, daily, rarely, once).
- **Context:** where they are (phone or wide screen, mid-session or away, one hand).
- **Cost of a mistake:** what goes wrong if they misread or mis-tap it, and whether it undoes.

Answer from the docs, VISION.md and the Owner's words where they settle it, as with any
grill question. A question neither settles goes to the Owner only if it is theirs to judge.

## Spec (`/to-spec`)

Every spec that touches the UI has a **UX** section. For each feature it gives the four
answers above, then derives, citing principle and section numbers:

- **Placement:** which page, how deep, and what it sits beside.
- **Pattern:** the design language's pattern it uses (§3), or the new one it needs.
- **Component:** the shadcn component the selection guide (§2) picks for that job. A component
  already on screen is never the reason.
- **Motion:** what moves, by which rule of §1.6, and what it does under reduced motion.
- **Copy:** the words, in the voice of §4.

**A new pattern goes into the language before it is used.** If a feature needs a pattern,
component job or token the language lacks, the spec says so, and the first ticket adds it to
`docs/design-language.md` (with an ADR when it changes a rule) before any code uses it.

A spec written before ADR 0030 gets its UX section before its next ticket starts.

## Tickets (`/to-tickets`)

Each UI ticket's acceptance criteria include the UX checks that apply to it, by number:
principle, design language rule, and the automated check that proves it (layout shift,
properties that move, reduced motion, phone first). A ticket that changes how something looks
or moves also asks for its demo recorded with `pnpm demo --before main`.

## Code review (`/code-review`)

The Standards reviewer gets `docs/ux-principles.md` and `docs/design-language.md` as standards
sources, beside CONTRIBUTING.md. A UI change that breaks a principle or a rule of the language
is a hard violation and blocks the merge until it is fixed or the docs change in the same PR
with an ADR. The Spec reviewer checks the UX section like any other requirement.

## Checks

`pnpm check:all` runs the UX checks with everything else, locally on push and in CI: the
source scans in `test/theme.test.ts` and `test/motion.test.ts`, and the phone e2e for layout
shift, motion and reduced motion. A new UX rule that a machine can check gets a check in the
same PR.

## Retro

Each retro after a merge answers one more question: **did the UX drift?** If the change needed
a call the docs didn't cover, or broke a rule the checks missed, the retro says so and the
next PR adds the principle, the rule or the check.
