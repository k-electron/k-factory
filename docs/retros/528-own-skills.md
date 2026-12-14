# Retro: ticket 528, the Stage prompts reach Matt Pocock's skills from the plugin in k-factory's own Workspace (this PR)

**Went well**

- Most of it was there: the pinned Claude Code check already installed the plugin and looked
  for each Stage skill (ADR 0053), and the repo's `CLAUDE.md` and `docs/agents/` were already
  Skills setup's marks. The gap was the skills k-factory's own development runs (`/tdd`,
  `/code-review`, `/domain-modeling`, `/improve-codebase-architecture`), which a build box had
  in its own setup and nothing checked the plugin for, and Skills setup's own skill.

**Went badly**

- Nothing in the build. Which build skills the plugin holds can only be seen on GitHub's
  runner, where the check may run the real Claude Code.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the build's list is read from the agent docs by the test, not kept by hand beside
  them, so a skill named in a doc and missing from the list fails a unit test, not the Host.
- Spec: every acceptance criterion has its check: each Stage skill, build skill and Skills
  setup's skill in the plugin (the pinned check); k-factory's own folder reads as set up
  (`test/claude-code.test.ts`); the guide and setup.md say so.

**UX drift:** none; no page changes.

**Way through:** no step changes.

**Did the docs drift?** setup.md step 2, the guide's first day and CONTRIBUTING say it. The
branch and worktree go with the merge.

**Change**

- A list that mirrors docs is derived from the docs in its test, so the two can't drift.
