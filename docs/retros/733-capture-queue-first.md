# Retro: ticket 733, the capture's add test checks the Host first (this PR)

**Went well**

- The CI page snapshot narrowed the failure to two readings: the field was empty, Add Idea was
  off, no chip and no status. Either the words never reached beta's draft, or the add landed and
  the capture was made afresh. Checking beta's queue on the Host before the status splits the two
  on the next sighting, with nothing loosened: every check the test made is still made.
- Two more WebKit failures on PR #732's run were filed the same morning (#734, #735). For #735,
  turning the sheet's slide off locally gave exactly the 5 frames CI saw, while CPU throttling
  gave more frames, not fewer. So that one reads as a real glitch, the sheet closing without its
  slide, not as a slow runner, and its frame check was left as it is.

**Went badly**

- #552's fix (letters typed as a pick lands) did not stop this test failing, so the earlier
  reading of #552 was at best half of it. A check on the Host's side in the first diagnostic
  would have told the two readings apart then.
- WebKit still can't run locally without an install that needs the Owner's yes, so none of the
  three can be reproduced here.

**What review found** (one pass: a test-only change of one assertion's place)

- Standards: the comment names the ticket, as the e2e specs' do. No smell.
- Spec: the issue's next step asks for exactly this check before the status. The issue stays
  open for a third sighting.

**Findings that affect real use:** none yet. #735 may: on an iPhone the Idea sheet may now and
then vanish instead of sliding away.
