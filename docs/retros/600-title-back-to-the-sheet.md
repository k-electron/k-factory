# Retro: ticket 600, Close Session and Up carry the Idea's title to its sheet (this PR)

**Went well**

- Measuring before choosing. Forcing the whole sheet into the crossover cost 30 to 40 ms of a
  frame headless; its header alone cost about 2. That turned a choice between ticket 422's frame
  budget and Storyboard 11's thread into a design that keeps both.
- The existing View Transition recorder (`e2e/view-transitions.ts`) and frame checks made the
  Red spec short: one transition, the name on both sides, no frame over budget.

**Went badly**

- My first spec read which parts of the sheet came while the page crossed before the sheet's
  Session row had drawn, so its first run read it as unset. The test now waits for the row
  first. It was the test's fault, not the app's.
- Ticket 422's two specs said "the sheet waits for the board to cross over", which this change
  makes untrue on purpose. They now say the sheet's sections wait, which is what the budget
  needs.
- CI caught what my local runs missed: `untilSheetRests` took the sheet's header, shown alone
  while the page crossed, for a sheet at rest, so a Session row was measured mid-rise. The
  framed header now carries `data-framed`, and the wait holds until it has gone. Every spec that
  uses the wait passed after it, 104 on the phone and 7 on desktop.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: the sheet's header became its own component (`IdeaHeader`), drawn alone while the
  sheet arrives and at the top of the details after. The Idea to carry is found in one small
  function beside the popstate handler. `changePage` gained a branch, not a second path. On a wide screen the Radix Sheet ran its
  own entrance when it mounted with the page; a second Red caught it, and `AppSheet` now skips
  the entrance of a sheet that opened while a page change ran, through one new prop on the
  shadcn Sheet for its overlay's class.
- Spec: each acceptance line has its test: one Back View Transition with the title shared, for
  Close and for Up; Storyboard 11's gap row moved to as built; demo 137.

**Findings that affect real use:** none to file.

**Did the UX drift?** It moved toward the design: the Storyboards had drawn this thread since
they were written, and rule 5 now says how a sheet arrives with its page.
