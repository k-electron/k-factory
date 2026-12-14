# Retro: ticket 178, a Waiting Session opens at its question in one tap (this PR)

**Went well**

- One place decides where an Answer goes. `answerPlace` now takes the screen's width, and a
  `useAnswer` hook in `web/src/attention.ts` is what Home's rows, the Session rows, Skills setup
  and the board's chips all call, so the phone's Reading view and the wide screen's own view
  can't drift apart between them.
- The board orders its Answers as Home orders its rows (Waiting before the Bell, then the
  oldest), so the board's one default Button is the Session that has waited longest.
- Storyboard 3's walk now steps through the Reading view at the question, inside its budget of
  three taps, so the storyboard checks the flow the ticket asked for.

**Went badly**

- My first Green put the chip and its Answer side by side but left the chip at full width, so
  on a phone the Answer was pushed off the board's right edge. The e2e found the button and
  clicked it, since Playwright scrolls it in, and passed. Only the regenerated docs screenshot
  showed it. The phone spec now checks the whole Answer is on screen, beside its chip, and the
  chip shrinks to share its row.
- The Bell e2e first failed because the page that rang it was still viewing the Session, and a
  Bell rung while a Device views it isn't kept (#354's rule). The spec now waits until the
  server has the Bell before it looks at the board.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: every caller now goes through `useAnswer` and no component builds the Answer's
  address itself. The chip's face was defined after the function that wraps it; it now comes
  first, so the board reads top down.
- Spec: the three acceptance criteria have phone e2e tests (Waiting, Bell, and the rest of the
  chip still opening the sheet), plus a wide-screen test that Answer keeps the Device's view.
  The ticket also says the rolled-up counts open the Session; since #471 those counts are
  marks beside Home's rows, which are the controls, so they stay marks (see the PR's Calls).

**Findings that affect real use:** none beyond what this PR fixes.
