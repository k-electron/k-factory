# Retro: Home's first Needs-you row takes the one default Button (ticket 874)

## What happened

Ticket 853 made a Waiting row's Answer outline and gave the default only to the first ended
row, so with only Waiting rows, the most common thing that needs the Owner, Home had no default
Button. That ran against design language 3.4 and against the Workspace page, where a Waiting
chip's Answer is the default. The code review of #868 found it.

## Change

`NeedsYou` works out its first row once, before the map, and that row's Button is the default:
Answer on a Waiting row, `Carry on…` on an ended one, Open Session on a Bell. Other Answers stay
outline and a later ended row's `Carry on…` stays secondary. `home-needs-you-phone.spec.ts`
holds the Waiting-only Home's one default on Answer; the Storyboard 1 and 3 walks take Answer as
Home's primary. The Design page specimen's fix Dialog now carries its row's title.

## Notes

- Net lines in `web/src`: +4 (+5, −3 in `NeedsYou.tsx`; the specimen's title swapped in place).
- The ticket's "every other row's Button is outline" reads against 853's filled fix; an ended
  row after the first keeps `Carry on…` secondary, as design language 2.4 says, and no Answer
  but the first is filled.
- UX drift: none. Way through: unchanged. Docs drift: design language 2.4 and Home's notes,
  Storyboards 1 and 3 (Storyboard 1's two columns now agree), the Check guide. No picture
  changed beyond Answer's fill on Home, left to the final picture pass.
- Done direct, with no grill.
- The branch and its worktree are removed with the merge.
