# Grill: groups inside a sheet get one label with a count (ticket 850)

19 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner, from ticket
850, its parent 828 and the amendment to 837 that it came from, PRINCIPLES.md (9, 11), design
language 1.2, 1.5, 2.3 and 2.4, ADR 0070, the grill and retros of ticket 837,
`test/one-of-each.test.ts`, `test/theme.test.ts` and the code on ticket 848's branch (main with
829 to 840 and the `xl` radius step). The agent's calls are marked **(call)**.

## The Owner's asks, summarized

Keep the codebase very tight: one piece, not a pattern pasted again; reuse the title tiers from
837 as a token rather than per-component tracking; replace the hand-made headings it supersedes.
Learn the pattern, don't copy the reference's values. Phone first, and keep k-factory's own row
sizes.

## What is there today

- **Groups in the Idea sheet** are labelled three ways. Progress's two folds (Tickets,
  Children) put the name at 14 px medium and a muted 12 px count at the row's end, by hand in
  `TicketsAndChildren`'s `Fold`. History and On GitHub are `h2`s at the Heading tier, 16 px
  medium, the size of a page's section. Recover, shown in the sheet's place, heads Conversations
  and Unsaved work the same way. None of the Heading-tier groups shows a count.
- **Pages** head their sections at the Heading tier: Settings' sections, Home's Needs you (its
  heading stands on the page, over the Card that holds its rows), and the board's Pipeline
  lines.
- **The sheet group box** is `@utility sheet-group`, `rounded-lg bg-shade-band p-3`. Since
  ticket 848 the phone's sheet and the cards are `rounded-xl` (14 px), so the box is already one
  step below them, and `test/theme.test.ts` already holds it at `lg`. A desktop side sheet has
  no corner.
- **Rows** already keep the kept rule: a `row`-size Item's title is 14 px and its one meta line
  12 px, Caption, one step below (ticket 837).
- Nothing in `web/src` sets `uppercase` today, and 4's voice is sentence case.

## Questions and answers

1. **What is a group, and what stays a section?** **(call)** A group is a set of rows, or the
   box that holds them, inside a sheet or a card: Progress's Tickets and Children, History, On
   GitHub, and Recover's Conversations and Unsaved work. A section of a page keeps the Heading
   tier: Settings' sections, Needs you (its heading is the page's, outside its Card) and the
   Pipeline's lines. So the Heading tier's use narrows from "a page or sheet" to "a page", and
   inside a sheet nothing is set at 16 px but its Title.
2. **What is left out?** **(call)** A form's fieldset legends (Workspace settings' Launch
   options, the Stage editor's This Stage) group fields, not rows, and keep shadcn's
   `FieldLegend`. The not-applied notice's "On GitHub" and "Yours" label one value each inside a
   notice. Home's tiles name a figure, not a group (3.8). The Idea sheet's Session box carries
   its own line ("Session at Build · Opus"), and "Open a Session at…" is a fold that acts; both
   keep their words.
3. **Token, component or both?** **(call)** Both, each as small as it can be. A fourth tier
   token in index.css's `@theme`, `--text-label`: 12 px, weight 500, +0.05 em (Tailwind's own
   `wider` step, a reputable value rather than the reference's), line height 16 px, so the
   style is one class and no `tracking-*` class comes back. Capitals and the muted colour are
   not a font-size's to carry, so a tiny `GroupLabel` component holds them with the count's
   markup: the name in `uppercase`, the count after it, `ml-auto`, at the regular weight.
   `lib/utils.ts` tells tailwind-merge that `label` is a size, as it does for the tiers.
4. **Its element?** **(call)** A fold's label sits inside a button, so by default the label is
   spans. With `heading`, it is a `div` holding an `h2`, so a sheet's groups stay headings for a
   screen reader and the count stays out of the heading's name. A component with that one prop,
   not an `as` prop: no other element is wanted.
5. **Capitals and the voice rule?** **(call)** The words stay sentence case in the source and
   the DOM; only the style draws them in capitals, so a screen reader and a search read
   "Tickets", and section 4 says so. The count is not capitalised.
6. **Which count?** **(call)** The count a group already has or that the Owner reads: Tickets
   and Children keep their "1 of 3 done" (k-factory's own words, not the reference's "2 / 3");
   Conversations shows how many; Unsaved work how many files. History is a log and On GitHub a
   fixed set of links, so neither gains a number that says nothing to act on; the count is
   optional. An empty group shows no count.
7. **Does the fold row change?** Its height, chevron and target stay FoldTrigger's (36 px, 44 px
   on a coarse pointer). Only its words move from 14 px medium in the foreground to the label,
   12 px in muted capitals, so Progress's two folds read as the sheet's other groups.
8. **`sheet-group` one step below?** Yes already, from ticket 848; nothing to build. **(call)**
   The design language's 1.5 already says so; the Design page's group specimen gains a
   GroupLabel, so it shows the box and its label together.
9. **A test that fails on a hand-made one?** **(call)** In `test/one-of-each.test.ts`:
   `uppercase` and `text-label` appear in no web source but `GroupLabel.tsx` and the Design page
   (which shows the type scale by class); the Idea sheet's group files (`TicketsAndChildren`,
   `IdeaHistory`, `OnGitHub`, `RecoverPane`) draw no `h2` or `h3` of their own and use
   `GroupLabel`; the section-heading test keeps every other `h2`/`h3` at `text-heading`. The
   Design page's tier test gains the Label, and `test/design-specimen.test.ts` asserts the group
   specimen uses `GroupLabel`.

## Plan

- **Files:** `web/src/index.css` (the token), `lib/utils.ts`, a new `components/GroupLabel.tsx`,
  `TicketsAndChildren.tsx`, `IdeaHistory.tsx`, `OnGitHub.tsx`, `RecoverPane.tsx`,
  `DesignFoundations.tsx`.
- **Red first:** the tests in question 9, committed failing.
- **GLOSSARY:** no new term; "group label" is the design language's word, not the domain's.
- **ADR:** one line in ADR 0070, "Group labels (ticket 850)". No ADR of its own.
- **Docs:** design language 1.2 (the Label row, Heading for a page's section), 1.5 (the group
  box takes a GroupLabel), 2.3 (a Progress fold's words are its label), 4 (capitals are the
  style's, the words sentence case); the guide's Idea sheet page says how its groups are
  labelled. No Storyboard names a group's size.
- **Pictures:** not retaken here (ticket 865 retakes them in one pass); the retro names the
  scenes that change.
- **Net lines in `web/src`:** about +20: the component and token against the hand-made fold
  label and four headings.

Flagged: nothing monumental.
