# Retro: a link to elsewhere nudges its trailing arrow on a mouse hover (ticket 856)

## What happened

A link that leaves the page gave a mouse no sign of where it goes beyond its colour. The only
links in the app with a trailing icon are the On GitHub rows, each ending in an outward arrow.

## Change

One utility, `link-nudge`, moves a link's trailing icon 2 px up and to the right at `hover`,
inside `(hover: hover)` and no reduced motion, so nothing moves under a finger or with reduced
motion. `LinkRow` in `OnGitHub.tsx` takes it. `link-nudge.spec.ts` checks the move on the
desktop and its absence on the phone and under reduced motion.

## Notes

- Net lines in `web/src`: +22 (+23, −1): the utility with its comment (15) and the anchor's
  props broken over lines once it took a class (6).
- The nudge goes the way the outward arrow points. lucide 1.x puts no icon name on its `svg`,
  so the utility can't tell a chevron from an arrow; a link ending in a chevron would need its
  own direction. None exists today.
- UX drift: none. Way through: unchanged. Docs drift: design language 1.5 (Nudge) and ADR 0070.
  No picture changed, as nothing moves at rest.
- Done direct, with no grill.
- The branch and its worktree are removed with the merge.
