# Grill: install, update, rollback and uninstall on a macOS runner (ticket 389)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, PRINCIPLES.md (6 and 10), ADRs 0051, 0052 and 0054,
`docs/setup.md` and the code on `main`. The calls the agent made are marked **(call)**.

## The ticket's questions

> how often it runs (on main, nightly, or on PRs that touch setup), how Tailscale is stood in
> for, and what "nothing behind" is checked against.

## Questions and answers

1. **How often does it run?** **(call)** On a pull request whose change can move the Host's
   steps, and on every run on `main`, as the pinned Claude Code check does (ADR 0053). No
   nightly: `main` already runs after every merge, and a nightly run would find a break a day
   late with no PR to blame.
2. **Which changes can move it?** The `k-factory` command and its helpers (`scripts/cli.ts`,
   `install-lib.ts`, `update-lib.ts`, `tailscale-serve.ts`, `recover-lib.ts`), the toolchain it
   bootstraps (`bootstrap.sh`, `fix-node-pty.mjs`, `.node-version`, `package.json`, the
   lockfile), the server's start on its data (`main.ts`, `config.ts`, `store.ts`,
   `snapshots.ts`, `version.ts`), the run itself and its stand-ins, `docs/setup.md` and
   `ci.yml`: `HOST_FILES` in `scripts/test-plan-lib.ts`. A migration is in `store.ts`, so every
   migration runs it.
3. **Does it gate?** **(call)** Yes. Install and update run the tests on the Host, so a test
   that fails on a Mac stops the Owner's install; that is the break this job is for.
4. **How is Tailscale stood in for?** A shell script, `test/fixtures/host/tailscale`, answering
   the four calls `k-factory` makes (`status --json`, `serve status --json`, publishing, taking
   down) with a placeholder login and node, keeping what is published in one JSON file. The
   run checks install published port 8443 to the server and uninstall took it down. A real
   tailnet would need a key in CI and a node that outlives the run, for no part of k-factory's
   own code.
5. **And Claude Code?** A stand-in that answers `--version`: install and status only ask that,
   and no Session starts. The real Claude Code is checked by its own job (ADR 0053).
6. **And GitHub?** **(call)** A local bare repo holds this change as `main`, so the run can
   push the newer commits an update needs; the clone is made from it as setup.md's step 3
   makes one with `gh repo clone`. The real `gh` runs, signed in with the job's token, since
   install stops when `gh auth status` fails.
7. **How is a failed update forced?** **(call)** A commit that imports
   `test/fixtures/host/forced-failure.ts` at the top of `src/server/main.ts`: in the Installed
   instance it takes a Snapshot, adds a table, moves the schema on by one, and exits, once, as
   a real migration does; every restart after exits too. So it builds and passes its tests, as
   a bad `main` would, and fails only at the restart, the case ADR 0052 is about. A real
   migration in `store.ts` would fail the tests that pin the schema first.
8. **What does going back have to show?** The code on the commit it had, the schema it had,
   no forced table, a `failed-` copy in `backups/`, the server answering, and the update's own
   words that it went back with the data.
9. **What is "nothing behind" checked against?** **(call)** The runner itself, before the
   install: the listings of `~/Library/LaunchAgents`, `~/Library/Application Support` and
   `~/Library/Logs`, launchd's jobs, k-factory's tmux socket and the processes under its
   folder, compared line for line after `uninstall --purge` and deleting the folder. Also: no
   LaunchAgent loaded, nothing on port 7780, nothing published.
10. **Delete which folder?** The run found setup.md's Remove left the folder step 3 made,
    `~/Library/Application Support/k-factory`, empty but there. Remove now deletes that folder,
    and `uninstall --purge` names it as what's left to delete.
11. **Where does it run, and is it safe?** `macos-latest`, free for a public repo. The script
    changes the Mac's own LaunchAgents, so it refuses to run outside CI.
12. **An ADR?** **(call)** No new one: ADR 0051 gains the job, as it gained the iPhone's.
