# Retro: the wide screen's Sheet travels 40 px with a fade (ticket 855)

## What happened

On a wide screen the Sheet slid in its whole width, 512 px, without a fade, a long travel for
something that only needs to arrive from its edge.

## Change

`ui/sheet.tsx` slides 2.5rem (40 px) from its edge on every side, and fades in at `open` and out
at `close`. The phone's Drawer is unchanged; under reduced motion the Sheet only fades, as
before. A desktop e2e (`sheet-travel.spec.ts`) measures the travel and opacity at the start and
end of each animation, and the motion test bans a whole-size slide in the Sheet.

## Notes

- Net lines in `web/src`: 0 (+5, −5): the classes on the lines that were there.
- tw-animate reads a bare step such as `slide-in-from-right-10` as a share of the size (10%,
  51 px here), not as Tailwind's spacing, so the 40 px is written as a length. The Green commit
  changed the Red unit test's pattern to match; the e2e caught it.
- UX drift: none. Way through: unchanged. Docs drift: design language 2.1's Sheet row and ADR
  0070. No picture changed, as nothing looks different at rest.
- Done direct, with no grill.
- The branch and its worktree are removed with the merge.
