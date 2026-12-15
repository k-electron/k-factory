# Grill: Update now from Settings on the phone (ticket 390)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, ADRs 0001, 0019, 0040 and 0052, Storyboard 17,
design language 2.2, 2.3, 3.4 and 3.10, `launchctl(1)`'s `kickstart`, and the code on `main`
(`scripts/cli.ts`, `scripts/update-lib.ts`, `scripts/install-lib.ts`, `src/server/version.ts`,
`src/server/server.ts`, `src/server/config.ts`, `web/src/components/SettingsPage.tsx`,
`web/src/version.ts`, `test/harness.ts`). The calls the agent made are marked **(call)**.

## The ticket's question

> Give Settings' Version section an **Update now** control that runs the same update as the
> hourly one.

## Questions and answers

1. **Who runs the update when the Owner presses Update now?** The same LaunchAgent that runs it
   every hour, `com.k-factory.update`. The server asks launchd to start it now with
   `launchctl kickstart gui/<uid>/com.k-factory.update`. It must not run `k-factory update`
   itself: the update restarts the server with `launchctl kickstart -k`, and a child of the
   server would go with it, mid-update. A kickstart runs the job as launchd's own, beside the
   server, with the PATH and log the install gave it.
2. **What if an update is already running?** `kickstart` without `-k` leaves a running job as
   it is (`launchctl(1)`), and the updater's `update.lock` stops a second run anyway. The page
   shows the running one's progress, with no Update now to press.
3. **Where can Update now be pressed?** **(call)** Only on the Installed instance
   (`K_FACTORY_INSTANCE=installed`), which is the only one with the LaunchAgent. A Dev checkout,
   a test Host and CI show the Version without the Button: there is nothing there to kickstart.
4. **Do running Sessions stay alive?** Yes, with nothing new. They run in tmux, which the
   server's restart doesn't touch (ADR 0001), and the hourly update already restarts the server
   this way. The test starts a Session, updates, and finds it still running.
5. **What progress can the page show?** The updater's steps: getting main, building and
   testing (the long one), restarting k-factory, and going back when the new version doesn't
   answer (ADR 0052). **(call)** The updater writes the step it is on into `update.lock`, the
   folder that marks a run, as `step.json`; the server reads it into `/api/version` as
   `updating`. Kept in the lock, it goes when the lock goes: a run that ended can't leave a step
   behind.
6. **Which component?** Progress: design language 2.2 names it for "a task with a known end,
   longer than 10 s: an Update". Its value is the step's place among the three, its label the
   step's words ("Building and testing, step 2 of 3"). It takes the Button's place in the
   Version section while the run lasts.
7. **Is Update now confirmed first?** No. Principle 9: what undoes isn't confirmed, and an
   Update that fails goes back, code and data (ADR 0052). It is an outline Button (2.3): the
   k-factory tab's primary stays the Appearance.
8. **How does the page follow the run?** **(call)** Settings' Version reads `/api/version`
   every 2 seconds while a run is on, and stops once the run's record is newer than the press.
   The changes stream doesn't carry it: the updater is another program and doesn't tell the
   server.
9. **What does the page show while the server restarts?** The Host goes away for some seconds.
   Home's and every page's Host-lost notice says so (ADR 0040), as for any restart. **(call)**
   The Version keeps its Progress at the step it last read, which is the restart, and keeps
   asking; once the server answers, the result shows. The notice isn't hidden: it is true, and
   one rule for a lost Host is simpler than two.
10. **What is the result, shown in place?** The Version's last-Update line, which already says
    "Updated from a to b, just now", "Up to date, checked just now", or "Update failed just now:"
    with the reason, including that it went back and what still runs (ADR 0052). A failed run
    also brings Home's notice (ticket 176). The line becomes a `role="status"` region, so a
    screen reader hears the result.
11. **And when the kickstart itself fails?** A Callout on the Button with launchctl's reason
    (3.10): the press failed, nothing ran.
12. **Does the page load the new version after an update?** No, and nor does it after an hourly
    one: an open page keeps its code until it is loaded again. Recorded, not moved here.
13. **How is it tested without launchd?** **(call)** The server takes an `Updater`, as it takes
    a `gh` program: launchd's on the Installed instance, none elsewhere, and in the harness a
    stand-in that does what the real run does, in its order: the press returns before anything
    runs; the lock and each step appear; the server restarts on the same port, tmux untouched;
    the record is written after the restarted server answers; then the lock goes. It writes
    them through the same functions the real updater uses, so their shapes can't drift.
14. **Which Storyboard step?** Storyboard 17's step 3, the k-factory tab: the Version gains
    Update now and its Progress; the budget gains "Home, update now: 3 taps (Settings,
    k-factory, Update now)", 2 once the Device remembers the tab.

## Decisions so far

- Update now kickstarts the hourly update's LaunchAgent; the server never runs the update.
- Shown only on the Installed instance.
- The updater writes its step into `update.lock/step.json`; `/api/version` carries it as
  `updating`.
- Progress in the Version while a run lasts, polled every 2 s; the Host-lost notice stays as it
  is during the restart.
- No confirmation; an outline Button; a Callout when the kickstart fails.
- The result is the existing last-Update line, made a status region.
