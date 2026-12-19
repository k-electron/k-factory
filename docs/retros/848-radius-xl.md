# Retro: a large radius step for surfaces (ticket 848)

## What happened

Ticket 830 left three radius steps, 6, 8 and 10 px. A 10 px group box in a 10 px card, or a
10 px notice in a 10 px dialog, had the same corner as what held it, so the nesting read flat.
Menus and a Select's list sat at 8 px, the size of the controls that open them, and the Popover
at 8 px too.

## Change

A fourth step, `--radius-xl`, is `--radius` + 4 px, 14 px, set in `index.css` over Tailwind's own
12 px. The rule: a surface is one step larger than what it holds. The Card (and a ButtonCard's
hit area), Dialog, AlertDialog, Popover and the phone's sheet, on its open edge, take
`rounded-xl`; menus and a Select's or Combobox's list move to `rounded-lg`, with notices, group
boxes and wells. The scan in `test/theme.test.ts` now allows the four steps and `full` and still
fails on any other; new checks hold each step to `--radius` and each surface and menu to its
step. Design language 1.5, ADR 0070 and the Design page's radius specimen say so.

## Notes

- Visible: cards on Home and the Design page's index are rounder; dialogs (Add an Idea, New
  Workspace, Finish), the Popover and the phone's sheet top corners go from 10 to 14 px; menus
  and Select lists from 8 to 10 px.
- The desktop side sheet stays flush on the screen's edge with no corner, as the registry ships
  it. 1.5 now says so.
- Pictures: capture, finish, home, new-workspace, flow-picker, move-to and session-menu, and
  the phone sheet scenes (idea-sheet in both Appearances, idea-start, idea-notes, sheet,
  tickets, build-ticket, history, on-github, routes, recover, carried-on-by-itself,
  stage-editor, workspace-settings) were retaken. The old finish picture still showed a chip
  squeezed to one letter per line behind the dialog, from before an earlier fix; the retake
  shows it as it is now.
- A full retake also showed small drift unrelated to this ticket in other scenes (a fold's
  chevron, the resizable grip); those pictures were left as they were.
- UX drift: none. Way through: unchanged. Docs drift: 1.5, ADR 0070 and the Design page
  specimen updated in this PR.
- The branch and its worktree are removed with the merge.
