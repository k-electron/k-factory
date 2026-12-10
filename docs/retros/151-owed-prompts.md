# Retro: #151, a restart types the Prompts it still owed (PR #161)

**Went well**

- Keeping the owed Prompt in the store, and forgetting it once typed or dropped, made the restart rule one line: replay what is still owed.
- Review caught a real gap before merge. A Session started by an earlier Instance had nothing owed, and the new Instance would have typed a later Prompt into a Claude Code that wasn't ready yet.

**Went badly**

- The test harness restarted in the same process without closing the old server, so the old server typed the Prompt itself and hid the gap. The Red commit had to add `close()` before the test meant anything.

**Change**

- A restart test now closes the old Instance first. A test that only passes because two Instances share a process doesn't count as evidence.

This retro is in #170's PR, the first one after the merge it covers.
