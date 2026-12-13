# Retro: issue 346, the Missing Workspace check removed a folder still being written to (this PR)

**Went well**

- A probe of the fake gh's call log at the removal showed the GitHub work that adding an Idea
  at Grill starts (the Issue, the Move's label, a read) still queued in 8 of 8 runs. The fake gh
  keeps its repo file and lock in the folder, so a call that started just before the remove
  could add an entry mid-walk: the ENOTEMPTY on main.
- Renaming the folder out of place takes it away in one step, as the Owner moving it would.
  Whatever still runs follows it, so the window is gone rather than narrowed, and the check
  still sees the Workspace go Missing.

**Went badly**

- No Red commit: the failure needs a write inside a sub-millisecond walk, and no switch in the
  fakes can put one there (80 runs of the old check under load all passed; a busy writer beside
  `rmSync` broke it 6 times in 30). The probe stands in for it, described in the PR.

**What review found**

- See the PR's Review section.

**UX drift:** none; a test only.

**Did the docs drift?** CONTRIBUTING's Tests section now says a spec takes a Workspace's folder
away by renaming it. The branch and worktree go with the merge.

**Change**

- A test that makes a folder go missing renames it away; it never removes a folder that work it
  started may still be writing to.
