# Retro: long scrolling areas fade at their foot (ticket 858)

## What happened

A long list in a sheet or a box of its own ended at a hard cut, so nothing said whether more was
below: the phone's drawer has one fixed height (ticket 191), the folder picker's rows fill a
phone's dialog, and Recover's Changed files stop at eight rows. The grill
(`docs/grills/2026-12-19-edge-fade.md`) ran with an agent standing in for the Owner; nothing in
it was monumental.

## Change

One utility, `scroll-fade`, in `index.css`: a mask that fades the area's foot by the smaller of
12% and 40 px. The fade's strength is the alpha of the mask's last stop, a registered number
(`@property --scroll-fade-alpha`), so it changes smoothly where a gradient would jump. Where the
browser drives an animation by scroll and motion isn't reduced, a scroll-driven animation on the
area's own scroll raises it to clear over the last 40 px; an area that doesn't scroll has an
inactive timeline, so it shows the base, no fade. Elsewhere, and under reduced motion, the fade
is static. It is on a sheet's body (drawer and side sheet), the folder rows and Changed files;
the Chat view (Go to latest), pages, pickers' lists, the Pipeline panel and the TUI view's
terminal keep a plain edge. No script listens to scroll. The Design page shows a long list with
it under 2.4.

## Notes

- Net lines in `web/src`: +55 (+59, -4): 38 in `index.css`, the utility and its comment, 17 in
  the Design page's example, and a class each at the three sites. The grill guessed about 30; it
  left out the specimen.
- Checked in the build box's Chromium 160 and WebKit 27.2 before building: an area with no
  overflow reads 1, a long one 0 at its top, 0.5 half way through the last stretch and 1 at its
  end, in both. WebKit resolves the value a frame after the box first draws.
- The cost was in the e2e, not the app. A scroll-driven animation shows in `getAnimations()` and
  its `finished` waits until the area is scrolled to its end, so every waiter for a sheet or
  dialog to rest hung: `untilSheetRests` first, then the folder picker's, the storyboards', the
  docs pictures', Settings' tabs', the Design page's, `untilAtRest` and one spec that lists what
  moves in a sheet. Each now leaves out an animation whose timeline isn't the document's, and the
  motion recorder doesn't count one as motion on a clock, since it follows the finger. A later
  waiter that awaits every animation on a page with a sheet open has to do the same.
- Lightning CSS writes the mask three times prefixed and once bare; harmless, and not worth a
  workaround.
- UX drift: none; the fade says "more below" where nothing did. Way through: unchanged. Docs
  drift: design language 1.6 (rules 1 and 8) and 3.8, ADR 0070, Storyboards 12 and 14, and the
  guide's sheet (Steer) and Recover (Intervene) paragraphs were updated here. No guide picture
  changed: the pictures are taken with animations run to their end, so a scroll area's fade
  shows cleared. The sheet and folder scenes were retaken with `--update-snapshots=all` and came
  out pixel for pixel the same, so none was committed.
- Locally on the iPhone project, `design-sections-phone`'s first test failed once in the run of
  ten specs and passed three of three alone: a flake under load, not this change.
- The branch and its worktree are removed with the merge.

## For ADR 0070

Taken into ADR 0070's line for ticket 858: sheets, the folder picker's rows and Recover's Changed
files fade their foot by the smaller of 12% and 40 px, clearing over the last 40 px of scroll
where the browser can, still elsewhere and under reduced motion.
