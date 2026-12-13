# Retro: issue 347, a test read the stand-in GitHub's repo file while gh was writing it (this PR)

**Went well**

- The Red test reproduces the CI failure every run, not by chance: a 4 MB Issue makes each of
  gh's writes long enough that a reader polling between them lands inside one, and it failed
  with the same "Unexpected end of JSON input" as `children.test.ts` did on CI.
- The fix removes the window rather than guarding it: both writers write the repo beside the
  file and rename it over, so a read without the lock sees the repo before or after a change.
  No read is retried, and `readRepo` stays lock-free, so tests polling the repo don't queue
  behind gh.
- The children test passed 50 runs in a row with the fix, with other work running beside it.

**Went badly**

- The write was copied in two places, `fake-gh.mjs` and `fake-repo.ts`, because the script
  can't import the TypeScript fixture; the comment that already ties the two together now
  covers the write too.

**What review found**

- The test removed `KF_TEST_LOG` from its own process to keep gh from logging; it now hands gh
  an environment without it.

**UX drift:** none; test fixtures only.

**Did the docs drift?** CONTRIBUTING's Tests section now names the stand-in GitHub and says
its repo file is replaced whole. The branch and worktree go with the merge.

**Change**

- A fixture that writes a file another process reads without a lock replaces it whole (write
  beside, rename), never with a plain `writeFileSync`.
