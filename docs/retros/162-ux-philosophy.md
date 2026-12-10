# Retro: #162, #163 and #169, the UX philosophy, design language and audit (PR #164)

**Went well**

- Starting the audit from each feature's intent, as the Owner asked, found gaps a component-by-component pass would have kept: a failed action that said nothing, a lost Host that looked like a slow one.
- Turning every transition and movement has to be smooth, without exception into ten numbered rules made each one checkable, so #187 could write tests for them.

**Went badly**

- The first draft leaned on alerts and meters, because the examples it started from did. The Owner had to say the language must cover all of UX.
- The branch grew three asks wide before it merged, and GitHub's merge failed twice with a server error, so the docs reached main late and #187 had to wait to cite them.

**Change**

- A UX ask lands as its own small PR before the work that cites it, and a feature's UX is decided at its grill, not audited later. The process ADR that follows this PR makes that the rule.

This retro is in #187's PR, the first one after the merge it covers.
