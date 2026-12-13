# Grill: an Update keeps the data safe (ADR 0052)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the Owner's question, PRINCIPLES.md (3 and 10), VISION.md,
ADRs 0001, 0003, 0014 and 0019, and the code on `main`. The calls the agent made are marked
**(call)**; the spec is #328, with tickets #329 to #333.

## The Owner's asks, summarized

- He also asked whether everything that needs storing goes into SQLite, and whether migrations are designed properly so that updates work cleanly.
- (Both were put as questions for the build to check.)

## Questions and answers

1. **Who takes the Snapshot, the updater or k-factory?** k-factory's Store, just before the
   first pending migration. Migrations run when the server opens the database, after an Update,
   a manual pull or a Dev restart alike; only the Store sees all three.
2. **When is no Snapshot taken?** On a new install (schema 0: nothing to keep) and when no
   migration is pending.
3. **Where?** `backups/` inside the data folder (principle 10): `uninstall --purge` removes it.
4. **How?** `VACUUM INTO`, not a file copy: the WAL may hold committed pages a plain copy would
   miss. It is synchronous, which suits the Store's constructor.
5. **How many?** **(call)** The last three, oldest removed first.
6. **What if the Snapshot can't be written?** **(call)** Nothing migrates and the server doesn't
   start, with the reason in the log.
7. **Old code, newer database?** Refuse to start, before any Snapshot or migration, naming both
   schemas, `backups/` and docs/setup.md. **(call)** No read-only mode: every page writes.
8. **When does the updater go back?** When the build or tests fail, as before, and now also when
   the restarted server doesn't answer.
9. **What goes back then?** The code always; the data only when the database's schema moved
   since the updater read it before the restart: then the newest Snapshot of the old schema
   taken since the run began. **(call)** The server is stopped first.
10. **What happens to what the new version wrote?** **(call)** The migrated database and its
    `-wal`/`-shm` move to `backups/` as a `failed-` copy, never deleted; the last three stay.
11. **What does Settings show?** **(call)** No new UI: the outcome stays failed (ADR 0019), with
    a reason that says what went back, and the old commit as running once it answers.
12. **How long before a restart doesn't answer?** **(call)** About 60 seconds, up from 20, so a
    slow migration isn't mistaken for a failure that would undo a good Update.
13. **Is everything the Owner would miss in SQLite, tmux, GitHub or the Device?** One gap: a
    deleted Idea's pending Issue close lived only in the server's memory, so a failed close or a
    restart first brought the Idea back at the next sync. **(call)** Fixed in this spec (ticket
    332). The rest is recorded in ADR 0052's audit.
14. **The oldest schema to test from?** Schema 1, the first install. **(call)** A frozen SQL
    fixture with data like the Owner's.
15. **A command to put a Snapshot back?** Out of scope; docs/setup.md gives the steps.

**UX:** nothing new on screen. **Docs:** docs/setup.md's Updates part, GLOSSARY.md (Snapshot,
Update), ADR 0052, this record and a retro per PR.
