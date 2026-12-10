# Retro: #156, every Session starts in focus view (PR #157)

**Went well**

- Claude Code's own docs gave a per-launch way in, `viewMode` in the launch's `--settings` and `CLAUDE_CODE_NO_FLICKER=1`, so the Owner's own Claude Code settings stay untouched.
- The fake records what each launch received, so a fresh and a resumed launch are both checked.

**Went badly**

- The stand-in can't draw Claude Code's fullscreen view, so there is no demo, and how scrolling and an Exited pane feel is unchecked until it runs on the Host.

**Change**

- ADR 0027 lists what only the Host can show, to check on the first real run.

This retro is in #149's PR, the first one after the merge it covers.
