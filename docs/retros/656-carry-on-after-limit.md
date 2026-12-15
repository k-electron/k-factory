# Retro: ticket 656, a Session the plan's limit stopped carries on by itself (this PR)

**Went well**

- Decision #651 had already settled the hard call (sent, not typed, beside ADR 0006), so the grill
  was about facts in the code: where the stop is noted, what the pane knows about later messages,
  and how Send waits for an owed Prompt.
- The stand-in already stopped on the limit (`/rate-limit`) and reported made-up windows, so the
  whole path, from the hook to the sent message, runs in a real tmux in the unit suite with a
  reset three seconds ahead.

**Went badly**

- The first rule compared the stop's second with the second of the last message sent. The test
  that sends a message right after the stop failed: both landed in one second. A second can't
  order two events; the pane's nudge count, noted at the stop, can. The Red commit's test fixture
  still names the first try's field.
- Spec review found a hole the grill missed: a Move onto a Continue Stage types its Prompt into
  the running Session, and the message would have sent it, against ADR 0006. A Red test and a fix
  followed. The grill had asked what the Owner might have typed, but not what k-factory types.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
subagent tool here)

- Standards: the rule lives in one module of pure functions (`carry-on-after-limit.ts`), so the
  poll's step in `Sessions` only reads, notes and sends. `stop === null` in the loop repeats a
  check the rule makes, kept so TypeScript knows the stop is there. The column `limit_answered`
  holds a stop's time; its comment says so. No smell added.
- Spec: the Move case above, now fixed. Every other criterion is met: once per stop, left alone
  when something was sent, when Closed, Exited or Stopped, or with no known reset; after any owed
  Prompt, as Send; the Switch, on by default; the row and History; ADR 0062, the guide and the
  Glossary.

**Findings that affect real use:** the Move case, fixed here; none to file. Unsent text the Owner
left in Claude Code's input goes with the message, as with Send; the guide says so.

**Did the UX drift?** No: the Switch sits under Plan usage, where the limit already shows, and the
note on the Session's row is a quiet line like its others (Storyboard 2's row).
