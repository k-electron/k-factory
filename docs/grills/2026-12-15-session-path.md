# Grill: a Session's PATH leaves out the Host's own Node and pnpm (ticket 618)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, the grill for ticket 527
(`docs/grills/2026-12-15-session-env.md`), Claude Code's tools reference (the Bash tool) and
hooks reference, and the code on `main` (`scripts/cli.ts`, `scripts/env.sh`, `scripts/dev.ts`,
`src/server/claude-launch.ts`, `src/server/tmux.ts`, `test/fixtures/fake-claude.mjs`). The calls
the agent made are marked **(call)**.

## Questions and answers

1. **Which PATH entries are the Host's own?** The ones inside the checkout the server runs
   from. The installed server's LaunchAgent puts `<checkout>/.runtime/bin` first
   (`scripts/cli.ts`). A server started with `pnpm dev` also has `<checkout>/node_modules/.bin`,
   which pnpm adds, and `. scripts/env.sh` adds `.runtime/bin`.
2. **Does Claude Code put the Owner's own Node back?** No. The tools reference: the Bash tool
   starts a non-interactive shell, sources `~/.zshrc`, and applies the aliases, functions and
   shell options it captures. It does not apply the variables `~/.zshrc` sets. So a Node that a
   version manager puts on the PATH in `~/.zshrc` never reaches a command, and the Host's
   `.runtime/bin`, kept by the login shell a Session starts under, does.
3. **Can the launcher drop them from Claude Code's own PATH?** **(call)** No. Claude Code, an
   npm install of it, the hooks and the status line may need what is there, and the tests'
   stand-in runs under the checkout's Node (`#!/usr/bin/env node`). As with `TMUX` (ticket
   527), only the project's commands lose them.
4. **How?** **(call)** Through the same `SessionStart` hook that writes to `CLAUDE_ENV_FILE`. It
   takes the pane's PATH, leaves out every entry that is the checkout or inside it, and writes
   `export PATH='…'`. Claude Code runs that before each Bash command (hooks reference). The
   checkout is the server's own folder, found from the server's code, never from the
   environment. The path goes into the hook's text in single quotes, as a `case` pattern.
5. **Why the PATH at SessionStart, not at each command?** The hook runs in Claude Code's
   environment, and Claude Code's own PATH doesn't change during a conversation. The hook runs
   again on resume and `/clear`, and writes the same line again.
6. **And PowerShell?** An `export PATH='…'` line in single quotes is a plain assignment, which
   the hooks reference says PowerShell commands take. The `unset` line from ticket 527 still
   keeps PowerShell from taking any (ticket 527's grill, question 6).
7. **An ADR?** **(call)** No. ADR 0006's #527 note gains the PATH.
