# Retro: issue 346, the Missing Workspace check removed a folder still being written to (this PR)

**Went well**

- A probe of the stand-in GitHub's call log at the removal showed the GitHub work that adding
  an Idea starts (opening its Issue, the Move's label, the sync that follows) still queued in 8
  of 8 runs. The stand-in keeps its repo file and lock in the folder, so a call that started
  just before the remove could add an entry mid-walk: the ENOTEMPTY on main.
- Renaming the folder out of place takes it away in one step, as the Owner moving it would.
  Whatever still runs follows it, so the window is gone rather than narrowed, and the check
  still sees the Workspace go Missing.
- Looking for the same cause elsewhere found two server tests (`test/api.test.ts`, a folder that
  went missing and one that became a file) that remove the folder straight after adding an
  Idea; they rename it now too. Tests that remove a folder with no Idea in it start no GitHub
  work there and were left alone.
- The check passed 50 runs in a row on 8 workers, and the two server tests 30 in a row.

**Went badly**

- No Red commit: the failure needs a write inside a sub-millisecond walk, and no switch in the
  fakes can put one there (80 runs of the old check under load all passed; a busy writer beside
  `rmSync` broke it 6 times in 30). The probe stands in for it, described in the PR.
- Waiting for the Idea's work to finish, as the issue suggested, would only narrow the window:
  every sync after a write runs gh in the folder again, and each gh call takes its lock there.

**What review found**

- See the PR's Review section.

**UX drift:** none; tests only.

**Did the docs drift?** CONTRIBUTING's Tests section now says a test takes a Workspace's folder
away by renaming it. The branch and worktree go with the merge.

**Change**

- A test that makes a folder go missing renames it away; it never removes a folder that work it
  started may still be writing to.
