# Retro: issue 276, GitHub CI and OSV-Scanner run after each merge to main (PR #277)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- The workflows ran again on each push to main and weekly, while ci:local stayed the PR gate;
  shards took the public runner's four vCPUs.
- The trigger test moved with the rule and fails any workflow that mentions pull requests.

**Went badly**

- It had to wait for the repo to go public before merging, or it would bill minutes again.

**UX drift:** none; CI.

**Did the docs drift?** No: CONTRIBUTING, AGENTS.md, PRINCIPLES.md's note and the script headers
changed with it.

**Change**

- A PR that must wait says so in its first line, as this one did.
