# Grill: shadows and shades on Home, the board, the Idea sheet and the Session page (#351)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #351, Storyboards 1 to 4 (and 5 to 10 where they share a
surface), design language §1.5, §1.6 and §3.12, the elevation tokens of #283 and the code on
`main`. The calls the agent made are marked **(call)**.

## Questions and answers

1. **Which seams are tested?** The phone, in a new `e2e/shadows-and-shades-phone.spec.ts`, in
   light and dark: on Home, the board, the Idea sheet and the Session page, each surface the
   Storyboards name has its token's shadow and ground, and nothing else casts a shadow. The
   desktop, in a new `e2e/elevation-lift.spec.ts`: a card and a chip lift under a mouse by a
   pre-drawn layer fading in, with no animated box-shadow and no layout shift (§1.6 rules 1, 3,
   12). The contrast unit test, which gains text on `shade-band`.
2. **How is "the same shadow as the token" checked?** A probe element takes
   `shadow-resting` (or overlay) and its computed `box-shadow` is the expected value; Tailwind adds
   transparent ring layers to every shadow, so both sides drop them before comparing.
3. **Which shadows were missing?** Home's cards already sat at `shadow-resting` (#399) but had no
   lift; the chips had none; the sheet and the Dialogs already sat at `shadow-overlay` (#283). So
   the work is: the lift on the cards, the resting shadow and lift on the chips, and the bands.
4. **How does a card lift?** With the existing `.elevation-lift`: a `::before` drawn at
   `shadow-raised` from the start, fading in by opacity while the card moves up 1 px by
   transform. No box-shadow is animated.
5. **Does a chip lift while dragged?** No. The chip left on the line fades to 40% and takes no
   lift; the copy under the pointer is already at `shadow-dragged` on the raised face.
6. **The Idea queue: `shade-band`, as #351 says, or the `shade-inset` well it is now?** The well.
   **(call)** Storyboard 10 and #259 made the queue a `shade-inset` well after #351 was written,
   and the well already sets it apart from the Pipeline, which is what the band was for. A band
   inside a well would be two grounds for one thing. Storyboard 1's row now says so.
7. **Do the Needs-you rows lift like the cards?** No. **(call)** They are a group at rest on the
   card face; §1.5 says height never marks status, and a row that rose under a mouse when the
   cards did would read as one more card.
8. **Which grounds take `shade-band`?** The Idea sheet's header, under the Flow's wash; the
   Session page's view switch, the Compose field's form and the terminal's key rows. The TopBar,
   the Reading view and the terminal take none (§3.12, "Where it never goes"). The Session row in
   the sheet and On GitHub already sat on `shade-band`.
9. **Does the Flow's wash still read on the band?** Yes: the wash is a gradient over the
   ground, and the flair test's contrast probe now measures it over the band.
10. **Contrast?** Text on `shade-band` passes 4.5:1 in both Appearances (the unit test). Two text
    colours on `shade-raised` in dark fall below it (danger at 4.44, grey words under a wash at
    3.89 to 4.28); that is a face #351 doesn't change, so it is filed as #624 rather than fixed
    here. **(call)**
11. **Docs?** The Storyboards: each step's Elevation and shade row moves to as built, the gaps
    naming #351 close, and the Storyboards with none left read built as designed. The docs
    screenshots that show these surfaces are taken again.
