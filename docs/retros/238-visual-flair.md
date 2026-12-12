# Retro: spec #238, k-factory gets its pizzaz (this PR, tickets 239 to 248)

**Went well**

- Ticket 239 landed the whole layer first: ADR 0046, the Decor role, the `reveal` token, the classes and the shared helpers (`useFirstDraw`, `stagger`, `usePauseWhenUnseen`, `usePresence`). Tickets 240 to 248 applied classes rather than wrote motion of their own, so the source scan and the reduced-motion block covered every one of them.
- The two e2e helpers it added, backdrop contrast and the loop check, turned "text reads over the wash" and "a loop rests while unseen" into numbers each ticket could assert in light and dark.
- The motion scan's new bans (box-shadow, filter, background-position) caught the focus ring's box-shadow transition in shadcn's inputs before any glow could copy it.

**Went badly**

- The wash alpha was capped by the contrast test but had no floor, and sat a step under what the bar allows. Home's and the Idea sheet's washes read faint in dark, and only eyes caught it. On a phone Home's opaque cards also cover most of its wash.
- Links in Claude's replies (spec 232) drew in the Accent's fill, 4.08:1 on the dark page. The contrast test checked text and markers, not links, so nothing failed.
- Spec 232 tinted the Owner's message with the Accent while this spec kept decoration to Decor. The two met only on the integration branch.
- Two implementers (tickets 240 and 241) stopped at the usage limit mid-ticket and had to be restarted from their commits.

**UX drift:** none left. No ticket added a control: the decoration sits on existing Cards, chips, Tabs, Sheets and Empties, the empty states keep one action each (New Workspace, and the Idea queue's add form above "No Ideas yet"), and the Pipeline picture is `aria-hidden` with the counts still in words. The Flow tabs, a set that grows with the Owner's Flows, predate this spec and stay for the UI audit (ADR 0047). Two rules the checks missed are now checked: the wash alpha is the strongest step the bar allows, and a link's colour (`link`) reads at 4.5:1 on every text surface.

**Change**

- Every token a test caps for contrast also gets a floor in the same test, so "safe" can't quietly become "faint".
- Every colour that draws words, links included, goes through `test/contrast.test.ts` in both Appearances.
- When two specs run at once and both touch looks, the second spec's first ticket lists the first spec's decorated surfaces and says which rule each falls under.
