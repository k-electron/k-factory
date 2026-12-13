# Retro: issue 215, actions that need the Host say they wait for it (PR #230)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- While the Host notice shows, every action that needs the Host is off and says "Waits for the
  Host" in its own box, coming back the moment the notice goes.
- Review gathered the hand-wired pickers and confirms into shared parts and one `useHostWait`.

**Went badly**

- Fields that save on their own still failed with a Callout while the Host was lost, and the
  Host notice covered the board's Add field on a phone: filed as tickets 226 and 227.

**UX drift:** ADR 0041 used "offline", a GLOSSARY _Avoid_ word; fixed.

**Did the docs drift?** ADR 0041's wording was corrected in the PR.

**Change**

- Walk the phone screen with the new state before review, not after.
