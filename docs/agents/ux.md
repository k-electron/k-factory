# UX at every step

How the skills build UX in from the start (ADR 0030). The rules are in `docs/ux-principles.md`
(the philosophy, numbered principles) and `docs/design-language.md` (tokens, which shadcn
component for which job, patterns, motion and voice). Read both before any step below that
touches the UI.

## Intents and Storyboards (ADR 0048)

An **Intent** is one thing the Owner sets out to get done, trigger to outcome, in one Job; its
**Storyboard** is the designed way through it, on a phone first (GLOSSARY.md). The Intents and
their Storyboards are in `docs/storyboards/` (the index is `README.md`, the parts are
`template.md`). The order is Storyboard, then components, then surface: first the way through,
then the component for each action on a step (UI choice, below), then the motion, colour, glow,
elevation and shade that carry the Owner from one step to the next. Two rules hold in every
Storyboard:

- **One thread:** what the Owner acts on stays visibly the same thing from step to step (an Idea's
  chip, title and Flow colour, as §1.6 rule 5's shared element). A step where it breaks is a gap.
- **The outcome lands:** the last step shows where the thing went, with what §3.12 allows.

Every UI change either changes the Storyboard of an Intent in the index or adds an Intent.

## UI choice (ADR 0047)

Every control, place and group of actions is chosen from what the Owner is trying to do, never
from what is on screen now. At each step below, for each one:

1. **Action:** what the Owner is doing with the control: going somewhere, looking, choosing,
   acting or entering text, and the Intent and step of its Storyboard it serves.
2. **The set:** how many options or actions, and whether the product fixes the set or it can
   grow (from the Owner's settings, from data, or as features arrive). Judge one that can grow at
   three times its size today.
3. **The row:** the row of the decision guide (design language §2, "From action to UI") that the
   Action and the set pick, and the section it names.
4. **The primary action:** which one it is, that nothing else in the view is default, and that it
   stays in the first screen on a phone with the set at three times its size.
5. **Steps:** no step that decides nothing: a picker with one option, a confirmation of what
   undoes, a Dialog to edit one field.

A row of Buttons that differ only in what they act on, a primary action in a menu, or a control
that won't hold its set as it grows is the usual miss.

## Grill (`/grill-with-docs`)

Settle the way through before mechanism. Name the Intents the work serves (from
`docs/storyboards/README.md`), or add one to the index, and record the steps of each Storyboard it
adds or changes. Then, for each thing the Owner will see or do, record in the grill's notes:

- **Job:** what the Owner is trying to get done.
- **Frequency:** how often it comes up (many times a day, daily, rarely, once).
- **Context:** where they are (phone or wide screen, mid-session or away, one hand).
- **Cost of a mistake:** what goes wrong if they misread or mis-tap it, and whether it undoes.
- **The set:** for each choice or group of actions, how many there are and whether the set can
  grow (UI choice, above).

ADR 0047's questions (UI choice, above) are answered inside each step. Answer from the docs,
VISION.md and the Owner's words where they settle it, as with any grill question. A question
neither settles goes to the Owner only if it is theirs to judge.

## Spec (`/to-spec`)

Every spec that touches the UI has a **UX** section. It opens with the **Storyboard**: which
Intents, which steps, each as built and as designed. The Storyboard changes in the spec's first
ticket, before any of its screens. For each feature the section then gives the four answers above,
and derives, citing principle and section numbers:

- **Placement:** which page, how deep, and what it sits beside.
- **Pattern:** the design language's pattern it uses (§3), or the new one it needs.
- **Component:** the decision guide's row (§2, "From action to UI") for each control, from its
  Action and its set, then the shadcn component §2.1 to §2.4 give for that job. A component
  already on screen is never the reason.
- **Actions:** the primary action, the others beside it, and what goes under More (UI choice,
  above).
- **Motion:** what moves, by which rule of §1.6, and what it does under reduced motion.
- **Decoration, elevation and shade:** each step's §3.12 block and its §1.5 level and shade.
- **Copy:** the words, in the voice of §4.

**A new pattern goes into the language before it is used.** If a feature needs a pattern,
component job or token the language lacks, the spec says so, and the first ticket adds it to
`docs/design-language.md` (with an ADR when it changes a rule) before any code uses it.

A spec written before ADR 0030 gets its UX section before its next ticket starts.

## Tickets (`/to-tickets`)

Each UI ticket names its Intent and the steps of its Storyboard it builds, and its acceptance
criteria include that Storyboard's walk passing at its budget. A ticket that changes a Storyboard
comes before the tickets that build its screens. Its acceptance criteria also include the UX
checks that apply to it, by number: principle, design language rule, and the automated check
that proves it (layout shift, properties that move, reduced motion, phone first). Each new or changed control names its UI
choice: the guide's row, and the primary action still in the first screen on a phone with its
set at three times its size. Demo videos aren't part of the repo, so
acceptance criteria don't ask for one.

## Code review (`/code-review`)

The Standards reviewer gets `docs/ux-principles.md` and `docs/design-language.md` as standards
sources, beside CONTRIBUTING.md. A UI change that breaks a principle or a rule of the language
is a hard violation and blocks the merge until it is fixed or the docs change in the same PR
with an ADR. So is a control the decision guide rejects for its Action and set (UI choice,
above), even where the component itself is used as §2 allows, and a step that breaks its
Storyboard's rules: the tap budget, the primary action in the first screen, one thread, a move by
a §1.6 rule. The Spec reviewer checks the UX section like any other requirement, and the steps
built against the Storyboard. A change that touches a Storyboard also gets the outside review,
below.

## Outside review

A third reviewer for any PR that adds or changes a Storyboard or a step of one (ADR 0048). It
built none of it, so it judges the way through as the Owner meets it, not as its builder meant it.

**Who:** a sub-agent started with a fresh context. Where the builder can't start one, the review
waits for a session that can; the builder never grades its own Storyboard in its place.

**What it gets, and nothing else:** the Storyboard file, `docs/ux-principles.md`,
`docs/design-language.md`, and the pictures the Storyboard's walk saved of each step, light and
dark (`test-results/storyboards/<project>/NN-slug/` after `pnpm test:e2e`, the `iphone` project
for WebKit and `phone` for Chromium; on GitHub, the e2e jobs' `storyboard-pictures` artifacts
for Chromium and the iphone jobs' `storyboard-pictures-iphone` ones for WebKit).
Never the code, the diff, the PR's description or the builder's notes, so what it grades is what
shows.

**The brief:** "You are reviewing one Storyboard of k-factory, the Owner's phone-first app, from
the Storyboard, the two docs and the pictures only. For each step, grade each of these pass or
miss, with a one-line reason that cites the principle or design-language section:

1. **Primary in the first screen:** the step's one primary action shows in the first screen of
   the phone picture, is the one default action there, and nothing else looks primary.
2. **Each action's component:** each action beside it uses the shadcn component its §2 guide row
   gives for its Action and its set at three times its size.
3. **The thread:** what the Owner acts on is visibly the same thing as on the step before (its
   chip, title, Flow colour), and the step says whose it is.
4. **The move:** the move into this step is one §1.6 rule names, and the shared element stays put.
5. **The decoration:** its §3.12 block, its §1.5 elevation and its shade sit where the design
   language allows, mean nothing, and leave text readable; none marks status, selection or focus.
6. **The budget:** the taps so far match the Storyboard's count, and no step decides nothing.

Then say whether the last step shows where the thing went. Report a table, one row per step, and
a list of misses."

**Where it goes:** the report is posted on the PR as a comment. A miss blocks the merge like any
review finding, until the step is fixed (and walked and pictured again) or the Storyboard changes
with a reason the PR states. The retro records what it caught.

## Checks

Every Intent in the index has a Storyboard file and a walk (`e2e/storyboard-NN-slug.spec.ts`)
that steps through it on a phone, in WebKit at an iPhone's width as well as Chromium, holds its
tap budget and each step's primary action in the first screen, and runs the motion checks on each
move. A strict check, `test/storyboards.test.ts` (ticket 293), holds the index, the files and
the walks to one another: every row links a written Storyboard by the `NN-slug.md` pattern, every
Storyboard has a row, every walk has its Storyboard, and every built Intent has its walk. Only a
row under Future Storyboards goes unwalked, and a walked one fails until its row moves to Intents,
so a UI change that adds an Intent brings its Storyboard and its walk. `pnpm check:all` runs the
UX checks with everything else, and GitHub CI runs them on each pull request (the source scans
also run locally on push): the source scans in `test/theme.test.ts` and `test/motion.test.ts`, and the phone e2e for layout
shift, motion and reduced motion. A new UX rule that a machine can check gets a check in the
same PR.

## Retro

Each retro after a merge answers one more question: **did the UX drift?** That includes a
control chosen from what was on screen rather than from its Action (UI choice, above), and the
way through drifting: a step added, a tap more, a thread broken. Where the outside review ran,
the retro says what it caught. If the change needed a call the docs didn't cover, or broke a
rule the checks missed, the retro says so and the next PR adds the principle, the rule or the
check.
