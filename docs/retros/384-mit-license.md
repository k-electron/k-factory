# Retro: issue 384, the repo is MIT licensed (this PR)

**Went well**

- The README test already read package.json and the README's sections, so one more test there
  ties the three places that state the license together: the README's License section and
  badge, `package.json`'s `license`, and the `LICENSE` file's first line and copyright.
- The grep for "license" found every place that said there was none: the README and
  `package.json`. The public-docs grill's call A keeps its default as a record and now carries
  the Owner's answer beneath it, so the grill no longer reads as open.

**Went badly**

- The docs-links check failed on the first Green run because `LICENSE` wasn't yet tracked: the
  check reads `git ls-files`, so a new file a doc links to has to be staged before it runs.

**What review found**

- Both passes (Standards, then Spec) were done by the same agent, one after the other, from a
  fresh read of the diff. Nothing to fix: the License badge comes from the grill's README
  outline ("License once there is one"), so it is in scope, not added on top.

**UX drift:** none; no screen changes.

**Did the docs drift?** The README's License section and badges, and the grill's call A, change
in this PR; no guide, setup or CONTRIBUTING page mentioned the license. The branch and worktree
go with the merge.

**Change**

- A new file that a doc links to is staged before the docs checks run, since they see only
  tracked files.
