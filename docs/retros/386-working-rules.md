# Retro: issue 386, AGENTS.md records the Owner's working rules (this PR)

**Went well**

- The rules were already written, in the briefs the build runs from outside the repo, so this
  was moving them in, not deciding them: the three routes in the Owner's own sizing words, grills
  without the Owner unless a decision is monumental, three levels of parallel work, a retro per
  merge, and only checkable state in reports.
- A unit test now holds AGENTS.md to the Owner's two sizing quotes word for word, and fails if
  the old "All work runs through…" line comes back.
- The README's "How it is built" said every Idea becomes a spec; it now names the three routes
  too.

**Went badly**

- AGENTS.md contradicted the sizing rule while every agent read it first; the
  briefs won only because they were read after it. The gap analysis found it, not a check.
- No outside review ran: the change is text an agent reads, with nothing to walk.

**What review found**

- See the PR's Review section.

**UX drift:** none; agent docs only.

**Did the docs drift?** Yes, that was the bug: AGENTS.md's Workflow said the opposite of the
Owner's rule. CONTRIBUTING's Work flow points at AGENTS.md and needed no change. The branch and
worktree go with the merge.

**Change**

- A rule the Owner gives the build lands in the repo's agent docs in the same day's PR, not only
  in a brief outside it.
