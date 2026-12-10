# 19. The update leaves its outcome for Settings

Amends ADR 0003: each update run now writes its outcome, and frees its lock on every exit.

Settings shows the commit the **Host** runs and how its last **Update** went, so the **Owner** can tell from a phone whether the hourly update is working (#8).

## Decision

- Each run of `k-factory update` ends with one outcome: **updated** (from one commit to another), **up to date**, or **failed**, with the reason. It writes that outcome to `last-update.json` in the data folder, replacing the one before.
- A run fails when GitHub can't be reached, git can't read the checkout, the checkout has local changes or can't be fast-forwarded, the new version doesn't build or pass its tests (it goes back to the commit it had), or the server doesn't answer after the restart. Any step that throws is a failure with a reason, never an exception. "Another update is running" is not a run, so it writes nothing.
- A failure says which commit still runs only when that is known: after a failed restart, or a failed way back, the checkout has moved and the card doesn't claim otherwise.
- The outcome is written before the lock is freed, so two runs can't overwrite each other's.
- The server reads its own checkout's commit once when it starts, and the outcome file on each request to `GET /api/version`. An update restarts the server, so the commit read at start stays true.
- A Version card at the end of Settings puts both in words.

## Considered Options

- **Reading `update.log`.** Rejected: it is free text for people, kept in `~/Library/Logs`, and would break the day a message changes.
- **Asking git on each request.** Rejected: the server already restarts on every update, so reading once is enough.
- **An "Update now" button.** Not asked for; docs/setup.md gives the command.

## Consequences

- Only the last run is kept, so an hour's "up to date" replaces yesterday's failure. `update.log` still has the history.
- The data folder holds one more small file, removed with the rest by `uninstall --purge`.
- A dev server has no update runs, so its card says none has run.
- Writing the outcome meant moving the update's steps into `scripts/update-lib.ts`. That also fixed a failed update leaving `update.lock` behind, which would have stopped every later update.
