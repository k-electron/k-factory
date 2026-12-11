# Retro: #152, the Recover screen (PR #210)

**Went well**

- The Spec review caught three real bugs before merge: a subfolder Workspace listed the whole repo's changes, a file added then deleted read as New, and two saves in the same second returned 500. Each got a Red test first.
- Retry on a failed read and relative times ("just now") came from the Standards review against the design language, not from the ticket.

**Went badly**

- A push from a worktree runs the pre-push hook with `GIT_DIR` set, and the Recover tests' git calls then acted on the real repository: junk commits on the branch, `core.bare=true` and a test identity in its config. Caught before anything was pushed and repaired by hand. #159's fix had been too narrow.

**UX drift:** no. Recover is a pane in the Idea sheet (ADR 0033) and uses the shipped notice and callout patterns.

**Change**

- The pre-push hook unsets `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR` and `GIT_PREFIX`, and every test that runs git passes `gitEnv()` (src/server/git-env.ts). Verified by running the tests with `GIT_DIR` set.

This retro is in the first PR after the merge it covers.
