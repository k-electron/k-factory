# Retro: groups inside a sheet get one label with a count (ticket 850)

## What happened

The Idea sheet named its groups three ways. Progress's Tickets and Children folds set their
name at 14 px medium with a 12 px muted count by hand; History and On GitHub, and Recover's
Conversations and Unsaved work in the sheet's place, were `h2`s at the Heading tier, the 16 px
of a page's section, with no count. The grill (`docs/grills/2026-12-19-group-label.md`) ran
with an agent standing in for the Owner; nothing in it was monumental.

## Change

A fourth tier token in `index.css`, `text-label` (12 px, medium, +0.05 em, 16 px line), and a
small `GroupLabel` that draws it in muted capitals with the group's count muted on the right;
with `heading` it is the group's `h2`, the count outside the heading's name. Progress's two
folds keep their "1 of 3 done", Conversations shows how many, Unsaved work how many files;
History and On GitHub have no count. A page's sections (Settings, Needs you, the board's lines)
keep the Heading. `sheet-group` was already one step inside the sheet's `xl` corner after ticket
848, and `test/theme.test.ts` already held it, so nothing changed there. Design language 1.2,
1.5, 2.3 and 4, ADR 0070, the Design page (a Label row in the type scale, a GroupLabel in the
group specimen), Storyboard 5's first-screen sum and the guide's Review and Intervene pages say
so. `test/one-of-each.test.ts` fails on capitals or the Label outside GroupLabel and the Design
page, and on a heading of its own in the Idea sheet's group files.

## Notes

- Net lines in `web/src`: +45 (+58, −13), against the grill's +20. GroupLabel is 26 lines, most
  of them its comment and props; the Design page's type row and labelled group specimen add 12.
  The call sites lost a line or two each, as they swapped one element for another.
- The words stay sentence case in the DOM, so the e2e locators by name and the guide's bold
  names (**Tickets**, **History**) still match; only the drawing is in capitals.
- The section-heading test's old name, "in sheets and pages", now reads "in pages".
- Tests: vitest 1204 passed; phone 91 passed and iPhone (WebKit) 88 passed on the 21 specs of
  the Idea sheet, Recover, the Design page and their Storyboards. No flake.
- Guide pictures not retaken, as asked: ticket 865 retakes them in one pass. A local compare
  run (not updating) shows these scenes change, 20 pictures: `build-ticket`, `flow-picker`,
  `history`, `idea-notes`, `idea-sheet` (light on both, and the phone's dark), `idea-start`,
  `on-github`, `recover`, `sheet` and `tickets`, phone and desktop in light.
- UX drift: inside a sheet nothing is at 16 px but its Title now, so a sheet's groups read one
  step below its title, as a row's meta line does below its title. Way through: unchanged. Docs
  drift: the docs above, in this change.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 850: a group inside a sheet or card is named by
`GroupLabel`, the `text-label` tier in muted capitals with its count; the Heading is a page's.
