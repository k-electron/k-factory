# Grill: a Session's commands run as in a terminal, k-factory's own beside the Host (ticket 527)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, PRINCIPLES.md 10, ADRs 0006 and 0053,
`CONTRIBUTING.md`, Claude Code's hooks reference (SessionStart, "Persist environment
variables"), its tools reference (the Bash and PowerShell tools) and environment variable
reference, tmux 3.4 run on a build box, and the code on `main` (`src/server/tmux.ts`,
`src/server/claude-launch.ts`, `src/server/config.ts`, `scripts/cli.ts`, `scripts/dev.ts`,
`scripts/local-slot.ts`, `test/harness.ts`). The calls the agent made are marked **(call)**.

## The ticket's question

> A Session's environment carries nothing of the Host's own (its port, data folder, tmux socket
> or `K_FACTORY_*` settings) into the project's commands.

## Questions and answers

1. **What of the Host's reaches a Session's commands today?** Three things.
   - `K_FACTORY_INSTANCE=installed`, `K_FACTORY_ALLOWED_LOGIN` and `K_FACTORY_CLAUDE`, which the
     install puts in the server's LaunchAgent (`scripts/cli.ts`). `TmuxDriver.env()` hands the
     server's whole environment to tmux, and tmux gives every pane the environment of the
     client that started its server. So `pnpm start` in k-factory's own repo, run from a
     Session, would take the installed preset: port 7780 and the Host's data folder.
   - `TMUX` and `TMUX_PANE`, which tmux sets in every pane. A bare `tmux` reaches the Host's
     socket through them, so a project's `tmux kill-server` would end every Session.
   - `KF_READY_CHANNEL`, which the launcher exports for the ready hook (ADR 0006).

   The port and the data folder reach a command only through `K_FACTORY_*`.
2. **Why not only stop handing `K_FACTORY_*` to tmux?** Run on tmux 3.4: a variable in the
   environment of the client that started the server is still there for a session that a later
   client starts without it. Sessions outlive an update of the Host (ADR 0052), and so does
   their tmux server, so a Host updated to this change would keep handing the old variables to
   new Sessions until the Mac restarts.
3. **So where do they go?** **(call)** Both places. `TmuxDriver.env()` leaves out `K_FACTORY_*`,
   so a tmux server it starts never holds them, and the launcher unsets every `K_FACTORY_*`
   before Claude Code starts, which covers a server an older Host started.
4. **Can `TMUX`, `TMUX_PANE` and `KF_READY_CHANNEL` go the same way?** No. k-factory's own
   hooks need them: the ready hook signals `KF_READY_CHANNEL` with a bare `tmux`, and the
   conversation hook sets the pane's options through `TMUX` and `TMUX_PANE`. Claude Code runs
   its hooks with its own environment (hooks reference: "A hook process inherits the parent
   environment").
5. **Then how do they stay out of the project's commands?** **(call)** Through
   `CLAUDE_ENV_FILE`. The hooks reference: SessionStart hooks get it, and "each Bash command
   runs the file's contents as shell code before the command itself". A third SessionStart
   hook of k-factory's appends `unset TMUX TMUX_PANE KF_READY_CHANNEL` to it. Claude Code and
   its hooks keep the three; every Bash command Claude runs starts without them, as in a
   terminal on the Mac. The hook runs again on resume, `/clear` and compaction; a second
   `unset` line does nothing.
6. **Does that line cost anything?** Only to the PowerShell tool. The hooks reference says
   PowerShell commands get the file's variables only when every line is a plain assignment, so
   an `unset` line keeps them from PowerShell commands. The tools reference: on macOS the
   PowerShell tool is off until `CLAUDE_CODE_USE_POWERSHELL_TOOL=1` is set and `pwsh` is
   installed. A Host on a Mac uses the Bash tool.
7. **And `CLAUDECODE` and `CLAUDE_CODE_CHILD_SESSION`?** Those are Claude Code's, which sets
   them in every command it runs (environment variable reference); a terminal on the Mac running
   Claude Code sets them too. They are not the Host's, and they stay.
8. **Is `CLAUDE_ENV_FILE` a new Claude Code input?** Yes. It goes on k-factory's list
   (`CLAUDE_CODE_INPUTS.environment`), so CI's pinned Claude Code check looks for it in the
   real program (ADR 0053), and the stand-in offers it to SessionStart hooks only because the
   list names it.
9. **With those gone, where does k-factory under development run?** On the Dev preset:
   `loadConfig` takes the Installed preset only when `K_FACTORY_INSTANCE` is `installed`, so
   `pnpm dev` and `pnpm start` use port 7790, `./.data` and the `k-factory-dev` socket, and
   the tests their own port 0, temporary folders and `kf-test-*` sockets (`test/harness.ts`).
   Nothing shares a port, folder or socket with the Host.
10. **Worktrees and local slots on macOS?** `scripts/local-slot.ts` keeps its locks in folders
    under the temp folder, made with `mkdir` and `rename`, which macOS has; the pre-push hook is
    `.githooks/pre-push`. A worktree is a plain `git worktree add`. Nothing in them is Linux's
    own.
11. **How does CI check a fresh clone in a Workspace on macOS?** **(call)** The macOS Host job
    adds a clone of the change as a Workspace on the Host it installed, opens a Session with the
    stand-in Claude Code, and has it run `scripts/bootstrap.sh`, `. scripts/env.sh` and
    `pnpm check:all` there as its Bash tool would, then a worktree and a push through the
    pre-push hook's slot. The Host's stand-in runs the tests' stand-in for a Session, under the
    Host's own Node by its path (`test/fixtures/host/claude`). Chromium only: the iPhone
    project's WebKit has its own job (ticket 391). The job's limit goes from 60 to 150 minutes
    for the browser suite on a Mac. What the project's own tools write under the user's folders
    is the project's, so the final "nothing behind" leaves out what appeared during that run.
12. **One pull request or two?** **(call)** Two, under this ticket. The first takes the Host out
    of a Session's commands (questions 1 to 9) and says how in `CONTRIBUTING.md`; it is checked
    on Linux with the real tmux and the stand-in Claude Code. The second adds the macOS run of
    question 11, which can only be tried in CI, and closes the ticket with its retro.
13. **Does the Host's PATH reach a Session too?** Yes. The server's LaunchAgent puts the Host
    checkout's `.runtime/bin` first on its PATH (`scripts/cli.ts`), and the login shell a
    Session starts under keeps it after the system's folders, so a project without a Node of
    its own earlier on the PATH gets the Host's. **(call)** Not in this ticket, whose criteria
    name the port, data folder, socket and settings: it is ticket 618, since the tests'
    stand-in Claude Code needs the checkout's Node on the PATH and taking it out needs its own
    look.
14. **An ADR?** **(call)** No new one. ADR 0006 gains a line: the launcher's environment is
    Claude Code's, and the project's commands get it less the Host's own.
