# Retro: issues 496 and 489, a CI job fails only on what it checks (this PR)

Two outages on GitHub's runners turned PR #473 red before any test ran: in a unit job the
runner refused bootstrap's OSV-Scanner download (403), and in an e2e shard the runner image's
Microsoft apt source answered 403 when Playwright's `--with-deps` refreshed apt. #473 changed
neither. Each cost a re-run and a look at a log.

**Went well**

- Both causes were in the job logs in plain words, and neither job used what failed: CI scans
  with Google's action, and the browsers' libraries all come from Ubuntu's archive.
- The fix is testable offline: bootstrap runs against stand-in Node and pnpm with a `curl` that
  is refused, and the apt step runs on a temporary folder of sources.

**Went badly**

- Bootstrap grew the scanner download (ticket 250, for `pnpm ci:local`) and every CI job took it
  along, though no job runs it. Nothing asked what each job needs from setup.

**What review found**

- Spec (blocking, fixed Red then Green): the failed job's log shows GitHub's image fetches
  Ubuntu's archive through `mirror+file:/etc/apt/apt-mirrors.txt`, so its source names no
  ubuntu.com address, and the first version of the apt step would have set Ubuntu's own source
  aside. The step now keeps a mirror list too, and the test has a source like the runner's.
- Spec: #496's "cache the pinned binary for the jobs that do" doesn't apply: no CI job runs
  bootstrap's scanner, as the OSV-Scanner workflow scans with Google's action.
- Standards (judgement, not done here): the Host's build also fetches the scanner it never runs
  (principle 10); filed as its own issue.

**UX drift:** none; nothing on screen changes.

**Way through:** no Storyboard changes; CI only.

**Did the docs drift?** CONTRIBUTING.md's `pnpm ci:local` entry says CI bootstraps without the
scanner; bootstrap's header and the workflow's comments say why. The branch and worktree go with
the merge.

**Change**

- When setup gains a download, say which jobs need it, and let the others skip it.
- Check a fixture against the real thing it stands for (here the runner's log) before trusting a
  test built on it.
