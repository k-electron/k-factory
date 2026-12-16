# Retro: issue 620, the long-frame check missed every hold (this PR)

**Went well**

- A best guess from reading the task's loop found the cause. Each turn read the clock once to
  test for the turn's end and once more to look for a gap. A hold that landed between the
  second read and the next test of the end left the turn ending at once, unseen: about one hold
  in two. Ten holds in a row going unseen is rare, which is why it showed once on main.
- The turn now lives in `e2e/held.ts`, with a unit test that lands a hold at every read of a
  turn. The old loop missed 1,000 of the 1,999; the new one, where one read does both, misses
  none. The page runs the same function.

**Went badly**

- Issue 568 added more holds instead of asking why one could go unseen; more holds only made
  the miss rarer.

**What review found:** the long-frame spec passes five times over on the phone project, beside a
full phone run on the same machine; lint, typecheck and the new unit test pass.

**Findings that affect real use:** none; only a check changed, and it is no looser: a gap is
still only counted inside a turn.

**Did the UX drift?** No.

**Did the docs drift?** No.

**Change**

- When a check needs an event to happen "once", read how it can be missed before adding retries.
