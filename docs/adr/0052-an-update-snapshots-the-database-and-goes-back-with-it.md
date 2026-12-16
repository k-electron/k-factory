# 52. An Update snapshots the database first, and goes back with it

Amends ADRs 0003 and 0019. Spec #328, grill `docs/grills/2026-12-13-safe-updates.md`. The Owner,
Dec 13:

- He also asked whether everything that needs storing goes into SQLite, and whether migrations are designed properly so that updates work cleanly.
- (Both were put as questions for the build to check.)

The base was sound: one `node:sqlite` database, append-only migrations counted by
`user_version`, one transaction per migration, the foreign-keys-off rebuild checked with
`foreign_key_check`, and store tests that undo migrations to stand in for older installs. What
was missing was a way back.

## Decision

- **A Snapshot before migrating** (ticket 329). When the Store opens a database that has a
  schema and is behind its code, it first writes a **Snapshot** with `VACUUM INTO` to the data
  folder's `backups/`, named `before-schema-<n>-<time>.db`, and keeps the last three. `VACUUM
  INTO` writes one consistent file that includes what the WAL holds; a copy of `k-factory.db`
  could miss it. A new install, or a database already up to date, takes none. When the Snapshot
  can't be written, nothing migrates and the server doesn't start: migrating with no way back is
  what this decision exists to prevent.
- **A database newer than the code is refused** (ticket 330). When `user_version` is above
  the number of migrations the code knows, the Store throws before any Snapshot or migration,
  naming both schemas, `backups/` and docs/setup.md, and the server prints that one line and
  exits 1. Not a read-only mode: every page writes, and a half-working app is worse than a
  clear stop. The phone shows the Host as unreachable (ADR 0040); the log says why. Amended by
  ticket 744: a database older than schema 15, the oldest the code upgrades, is refused the same way.
- **An Update that doesn't answer goes back, code and data together** (ticket 331). Before,
  the updater went back only when the build or tests failed; a restart that didn't answer left
  the new code in place. Now, when the restarted server doesn't answer within 60 seconds (it
  was 20, too short for a Snapshot and migrations), the updater stops the server, goes back to
  the commit it had and builds it, and, if the database's schema moved since it read it before
  the restart, puts back the newest Snapshot of the old schema taken since the run began. The
  database it replaces, with its `-wal` and `-shm`, moves to `backups/` as a `failed-` copy,
  never deleted; the last three stay. Then it starts the server and waits for an answer.
- The outcome stays **failed** (ADR 0019), with no new UI: the reason says it went back and
  whether the data went back too, and the old commit is running once it answers. When going
  back fails, when there is no Snapshot to put back (older code isn't started on newer data),
  or when the old commit doesn't answer either, the reason says so and nothing claims a commit
  runs.
- The Store takes it, not the updater: migrations run when the server opens the database, after
  an Update, a manual pull or a Dev restart alike, and only the Store sees all three.
- The Snapshots live inside the data folder (PRINCIPLES.md 10), so `uninstall --purge` removes
  them, and without `--purge` they stay with the data.

## Considered Options

- **A copy of the file.** Rejected: committed pages can sit in `k-factory.db-wal`.
- **`DatabaseSync.backup`.** Rejected for now: it is asynchronous, and the Store opens and
  migrates in its constructor; `VACUUM INTO` does the same job synchronously.
- **Down migrations.** Rejected: each would need its own code and tests, and a Snapshot already
  puts back exactly what was there.
- **Keeping every Snapshot.** Rejected: the database is a few megabytes, but it grows with the
  History, and three cover a run of bad Updates in a day.

## Consequences

- An Update that migrates takes a moment longer and leaves one file in `backups/`.
- Going back loses, from the app, whatever the new version wrote before it was taken out; it
  stays on disk in the `failed-` copy.
- A disk too full for a Snapshot stops the start, with the reason in `server.log`.

## What lives where (the audit)

The Owner's first question: is everything necessary in SQLite? Read on `main`, Dec 13:

- **SQLite** (`k-factory.db`): Workspaces, the Pipeline, Flows, Routes, Overrides, Ideas with
  what the board last read from GitHub and the edits GitHub hasn't taken, Moves, Sessions and
  their opens and conversations, owed Prompts, Plan usage.
- **tmux** (ADR 0001): whether a Session runs, and what its hooks and status line set on its
  pane (Waiting, the Bell, Context fill), which tmux reports again after a restart.
- **GitHub**: each Idea's Issue, its Tickets and Child Ideas, which the board reads back.
- **The Device's storage** (design language 3.9, ADR 0050): Appearance, the Session view,
  Smart typing, drafts and edits held while the Host is lost. Each belongs to that Device.
- **The data folder, beside the database**: `last-update.json`, the last Update's outcome (ADR
  0019), and `update.lock` while one runs. Written by the updater, which doesn't open the
  database; losing it loses only the Version card's last line.
- **Outside the data folder**: the LaunchAgents (which carry the allowed login) and `tailscale
  serve`, both set by `install`; the logs; Claude Code's own Transcripts. Install sets them
  again.
- **Only in the server's memory**: GitHub's ETags and cached answers (read again), Prompts being
  typed (owed Prompts are in SQLite, ticket 151), and jobs under way, which a stop waits for.

Two things were found in memory that the Owner would miss:

- **A deleted Idea's Issue still to close.** When the close failed (GitHub unreachable) or the
  server restarted before it ran, the next sync found the Issue open and brought the Idea back.
  Ticket 332 keeps the pending close in SQLite.
- **An Issue being opened when the server stopped without waiting** (a crash, not an Update's
  restart, which waits). The Idea is in SQLite; only its Issue is missing. Recorded, not moved:
  the Idea isn't lost, and a crash is rare.
