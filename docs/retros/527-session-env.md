# Retro: ticket 527, a Workspace's Sessions run the project's own setup and tests, k-factory's beside the Host (PR 619 and this PR)

**Went well**

- The grill looked up each fact before making a call. Three of them settled the design:
  - Claude Code runs `CLAUDE_ENV_FILE`'s code before each Bash command, so the pane's `TMUX` can
    leave the project's commands while Claude Code and k-factory's hooks keep it.
  - tmux 3.4, run on a build box, showed that a server keeps its first client's environment for
    later sessions. So `K_FACTORY_*` is dropped twice: from tmux, and in the launcher.
  - `CLAUDE_ENV_FILE` is on the Claude Code inputs list, so CI's pinned check looks for it.
- The tests' stand-in Claude Code gained `/bash`, built from the docs, and the Session test
  reads the environment of a real command in a real pane.
- The macOS Host job now develops k-factory from a Workspace on the Host it installed. A fresh
  clone bootstraps, runs `pnpm check` and one browser spec, makes a worktree and pushes through the pre-push hook's
  slot, and the Host's server runs on throughout.

**Went badly**

- The ticket was two pieces of work, and only one of them could be run here: the macOS run is
  tried only in CI, an hour a go. It went as two PRs under one ticket.
- The Host's own PATH also reaches a Session (its `.runtime/bin`), which the ticket's criteria
  don't name. It is ticket 618.
- The first macOS run waited its whole 90 minutes for a command the Session never ran. The
  script cleared the Session's input before the Stage's Prompt was typed into it, so the
  message went in after the Prompt, on the same line, and the stand-in read no `/bash`. The
  script now waits for the Prompt before clearing it, and stops after two minutes, showing the
  pane, when the command hasn't started.
- The second macOS run found a real gap in CONTRIBUTING.md's steps: a plain `pnpm install` on
  macOS leaves node-pty's prebuilt `spawn-helper` without its execute bit, so every test that
  opens a terminal failed with "posix_spawnp failed". Only `k-factory install` restored the
  bit. `pnpm install` now does too, as a `postinstall` script.
- The third macOS run failed in the Host's own tests: `session-env` read the stand-in's `env`
  output as soon as the line showed, but the stand-in shows the line before it runs the
  command. The test now has the command write its file whole and move it into place, and waits
  for it.
- The fourth run got to the browser tests: 743 passed and 7 failed, on macOS alone (ticket 623).
  Some look like load, one like macOS's fallback fonts. Fixing them is its own work, so the
  Session runs `pnpm check` and one browser spec for now, and #527 stays open on its second
  criterion until ticket 623 brings back `check:all`.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: `CLAUDE_ENV_FILE` was first put on the launcher's `environment` list, which a test
  holds to exactly what the launcher exports. It has its own `hookVariables` list now, which
  the pinned check also searches.
- Spec: part 1 met the first, fourth and fifth criteria. This PR meets the third, and the
  second but for the whole browser suite, checked by the macOS Host job; ticket 623 has the
  rest, so #527 stays open.

**Tickets filed**

- 618: a Session's PATH leaves out the Host's own Node and pnpm.
- 623: the browser tests fail 7 on a macOS Host, so `check:all` doesn't pass from a Workspace
  there.
