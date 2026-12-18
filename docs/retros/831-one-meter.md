# Retro: one progress bar, the Meter (ticket 831)

## What happened

Two bars drew the same track and fill. The Meter showed a level against a limit, and shadcn's
Progress, used only by Settings' Version section, showed an Update's steps. A third file,
`components/Progress.tsx`, was no bar at all: it is the Idea sheet's Tickets and Child Ideas.

## Change

The Meter takes its `lines` as optional. With them it is a `role="meter"`, ticks on its track and
coloured by level; without them it is the one progress bar, a `role="progressbar"` filled in the
primary colour. The Version section draws its Update's steps with it, and `ui/progress.tsx` is
gone. The Idea sheet's part is `TicketsAndChildren`; its section keeps the name Progress on
screen, which is what the Owner reads.

## Notes

- The Update's bar now has the Meter's finish, brightening toward its tip; otherwise it looks
  as before. Its e2e checks it is the Meter.
- The design specimen showed Progress as "not in the app yet", which was stale; it now shows the
  Meter as a progress bar.
- Biome can't read a role chosen at run time, so the Meter carries one suppression, with why.
- UX drift: none. Way through: unchanged. Docs drift: the component table and the specimen were
  updated here; no guide picture moved.
- The branch and its worktree are removed with the merge.
