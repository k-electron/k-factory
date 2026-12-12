# UX at every step

How the skills build UX in from the start (ADR 0030). The rules are in `docs/ux-principles.md`
(the philosophy, numbered principles) and `docs/design-language.md` (tokens, which shadcn
component for which job, patterns, motion and voice). Read both before any step below that
touches the UI.

## UI choice (ADR 0047)

Every control, place and group of actions is chosen from what the Owner is trying to do, never
from what is on screen now. At each step below, for each one:

1. **Intent:** what the Owner is doing: going somewhere, looking, choosing, acting or entering
   text, and for which job.
2. **The set:** how many options or actions, and whether the product fixes the set or it can
   grow (from the Owner's settings, from data, or as features arrive). Judge one that can grow at
   three times its size today.
3. **The row:** the row of the decision guide (design language §2, "From intent to UI") that the
   intent and the set pick, and the section it names.
4. **The primary action:** which one it is, that nothing else in the view is default, and that it
   stays in the first screen on a phone with the set at three times its size.
5. **Steps:** no step that decides nothing: a picker with one option, a confirmation of what
   undoes, a Dialog to edit one field.

A row of Buttons that differ only in what they act on, a primary action in a menu, or a control
that won't hold its set as it grows is the usual miss.

## Grill (`/grill-with-docs`)

Settle UX intent before mechanism. For each thing the Owner will see or do, record in the
grill's notes:

- **Job:** what the Owner is trying to get done.
- **Frequency:** how often it comes up (many times a day, daily, rarely, once).
- **Context:** where they are (phone or wide screen, mid-session or away, one hand).
- **Cost of a mistake:** what goes wrong if they misread or mis-tap it, and whether it undoes.
- **The set:** for each choice or group of actions, how many there are and whether the set can
  grow (UI choice, above).

Answer from the docs, VISION.md and the Owner's words where they settle it, as with any
grill question. A question neither settles goes to the Owner only if it is theirs to judge.

## Spec (`/to-spec`)

Every spec that touches the UI has a **UX** section. For each feature it gives the four
answers above, then derives, citing principle and section numbers:

- **Placement:** which page, how deep, and what it sits beside.
- **Pattern:** the design language's pattern it uses (§3), or the new one it needs.
- **Component:** the decision guide's row (§2, "From intent to UI") for each control, from its
  intent and its set, then the shadcn component §2.1 to §2.4 give for that job. A component
  already on screen is never the reason.
- **Actions:** the primary action, the others beside it, and what goes under More (UI choice,
  above).
- **Motion:** what moves, by which rule of §1.6, and what it does under reduced motion.
- **Copy:** the words, in the voice of §4.

**A new pattern goes into the language before it is used.** If a feature needs a pattern,
component job or token the language lacks, the spec says so, and the first ticket adds it to
`docs/design-language.md` (with an ADR when it changes a rule) before any code uses it.

A spec written before ADR 0030 gets its UX section before its next ticket starts.

## Tickets (`/to-tickets`)

Each UI ticket's acceptance criteria include the UX checks that apply to it, by number:
principle, design language rule, and the automated check that proves it (layout shift,
properties that move, reduced motion, phone first). Each new or changed control names its UI
choice: the guide's row, and the primary action still in the first screen on a phone with its
set at three times its size. Demo videos aren't part of the repo, so
acceptance criteria don't ask for one.

## Code review (`/code-review`)

The Standards reviewer gets `docs/ux-principles.md` and `docs/design-language.md` as standards
sources, beside CONTRIBUTING.md. A UI change that breaks a principle or a rule of the language
is a hard violation and blocks the merge until it is fixed or the docs change in the same PR
with an ADR. So is a control the decision guide rejects for its intent and set (UI choice,
above), even where the component itself is used as §2 allows. The Spec reviewer checks the UX
section like any other requirement.

## Checks

`pnpm check:all` runs the UX checks with everything else, and GitHub CI runs them on each pull
request (the source scans also run locally on push): the
source scans in `test/theme.test.ts` and `test/motion.test.ts`, and the phone e2e for layout
shift, motion and reduced motion. A new UX rule that a machine can check gets a check in the
same PR.

## Retro

Each retro after a merge answers one more question: **did the UX drift?** That includes a
control chosen from what was on screen rather than from the intent (UI choice, above). If the
change needed a call the docs didn't cover, or broke a rule the checks missed, the retro says so
and the next PR adds the principle, the rule or the check.
