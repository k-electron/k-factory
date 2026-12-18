# Design study: what a polished agent dashboard teaches k-factory's UI

Issue #828. Compared on 2026-12-18 with main at 8aec870. The reference was a dense, calm shadcn/ui
dashboard for AI agent analytics, looked at on a phone (500px) and a desktop (1440px), light and
dark. Its values were measured from zoomed screenshots, so they are approximate, and its motion was
watched, not timed.

**Summary.** The reference feels calm because it repeats a few things exactly: one row recipe, one
number style, one status set, a short motion vocabulary, and shadows only where something floats.
k-factory already has most of these parts. They drift. The work is mostly deleting the drift, then a
few grills for the pieces that need a decision.

The Owner's rule for all of it: keep the codebase tight. Prefer the shadcn/ui, Base UI or Radix
pieces already in `web/src/components/ui/`, and reputable libraries, over new code. Delete
duplicates rather than wrap them.

## 1. Design language

- **Flat surfaces, borders for structure.** Cards separate by a 1px border and a slight surface
  step, not by shadow. Shadows belong to popovers, menus, sheets and dialogs. k-factory gives cards
  and chips a resting shadow. Decided: shadows only on floating layers (#835).
- **One row recipe.** Every list row is the same: a leading icon or status, a title, one muted meta
  line, a trailing slot for a value or an action. k-factory builds rows several ways (#837).
- **Problems are fixed where they show.** A row with a problem offers its fix in a small popover
  (#840).

## 2. Component tolerances

- **Radius in three steps.** k-factory's tokens give 6, 8 and 10px, but `ui/card.tsx` uses
  `rounded-xl`, which has no token, and some places use bracketed values (#830).
- **One progress bar.** `ui/progress.tsx` duplicates the Meter and only the Version section uses
  it. `components/Progress.tsx` is a different thing with a colliding name (#831).
- **Targets and icons.** IdeaChip is 32px tall on touch, some icons in controls are `size-3`, and
  WorkspacePage scrolls with `ScrollArea` where every other page uses `PageMain` (#833).
- **Pasted patterns.** A section heading's classes appear seven times, a sheet group box three times,
  and four components hand-roll a fold trigger (#837).

## 3. Motion

The reference moves on every state change, briefly and the same way each time: a short fade or
slide on open, a faster exit, a quick hover, and values that count or fill in once. Nothing loops
except a busy indicator.

k-factory has four motion tokens (open 300ms, close 200ms, hover 100ms, reveal 450ms) and a motion
audit, but several places use their own durations and curves: the drawer, the app sheet's slide
away, raw `duration-*` classes in `ui/`, the skeleton's pulse and Go to latest's glow (#829). Every
pressable thing should have the same hover and the same busy state (#840).

## 4. Typography

- **Numbers** use tabular figures and a muted denominator or unit (`42 / 200k`). k-factory uses
  tabular figures only in the two meters (#836).
- **Title tiers.** Three sizes cover the reference. k-factory's primitives use more, and two keep
  shadcn's `tracking-tight` against the design language (#837).
- **Code text** appears at four sizes in k-factory; one, 13px to match the terminal, is enough
  (#834).
- The TopBar title renders 16px; the design language said otherwise. Decided: 16px stays, the docs
  change (#832).

## 5. Visuals

- **Segmented tick meter.** A row of short ticks that fill left to right reads at a glance on a
  phone and fits in a row's trailing slot where a long bar does not. It should be a variant of the
  Meter, with the same thresholds (#838).
- **A meaning line.** Under a number, one muted line says what it means now, for example when a
  limit is reached at the current rate. Home could open with a few stat tiles that carry this
  (#839).
- **Status set.** A small fixed set of states, each with one color, icon and label, used by every
  badge and dot. k-factory's "Missing" badge differs between the specimen and Home (#836).
- **Charts** (sparklines, a bar chart of history) are left out until k-factory keeps history worth
  charting.

## 6. Order

Direct fixes first, since each is small and tightly defined: #829, #830, #831, #832, #833, #834,
#835. Then grills, each through `/grill-with-docs`: #836 numbers and status, #837 shared pieces
(the row recipe last), #838 tick meter, #839 meaning lines and stat tiles (after #836), #840 rows
that fix in place, with hover and busy (after #837).
