# Retro: Home's Add Idea stands flat under a finger (ticket 873)

## What happened

The code review of ticket 867 found that Home's TopBar Add Idea, an icon Button, still carried
`decor-press` and its press handlers. Once ticket 849 gave `decor-press` a 1 px shift for cards
and chips, the Button moved under a finger, where design language 1.5 has a control stand flat.
Small and tightly defined, so it went direct, test first.

## Change

`decor-press`, `pressHandlers` and their import are gone from the Button in `HomePage.tsx`;
nothing else changes. A phone spec in `e2e/home-flair-phone.spec.ts` holds a finger on Add Idea
past the `hover` timing and finds no shift and no `data-decor-pressed`, then sees the capture
open; it failed first with `0px 1px`. The card spec beside it still sees a card press 1 px down.

## Notes

- Net lines in `web/src`: -4.
- Docs drift: design language 1.5's Lift and press now says a Button doesn't press, and
  Storyboard 20's Decoration row for step 1 says none. The guide names no press, so it is
  unchanged; no picture changes, since a picture shows nothing pressed.
- `test/host-stand-ins.test.ts`'s Claude Code stand-in test fails on the build box with and
  without this change (a tmux `kill-server` that fails); not this change's.
- UX drift: none. Way through: unchanged.
- The branch and its worktree are removed with the merge.
