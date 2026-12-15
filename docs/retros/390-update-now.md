# Retro: ticket 390, Update now from Settings on the phone (this PR)

**Went well**

- The grill settled the one real risk before any code: the server must not run the update
  itself, because the update restarts the server and a child of the server would go with it.
  Update now asks launchd to start the hourly update's LaunchAgent now, so the pressed run and
  the hourly one are the same run.
- Progress came cheaply. The updater already holds `update.lock` while it runs, so the step it
  is on goes into that folder and leaves with it; nothing can be left behind by a run that
  ended.
- The harness's stand-in for launchd's update writes its lock, steps and record through the
  same functions the real updater uses, in the same order, and restarts the server on the same
  port with tmux untouched. So the e2e covers the restart a real Update makes, including a
  Session that outlives it.

**Went badly**

- A Settings test looked for the Version's last-Update line by the word "update". This
  branch's own commit subject says "Update now", so the commit line matched too. The test now
  finds the line by its status region. Without the change, the test would have failed on main
  once this merged.
- The first unit test change wrote step lines into the list of what ran, which broke six
  older tests' exact lists. The steps are now recorded apart from what ran.

**What review found** (two passes, one after the other, each from a fresh read of the diff;
no subagent tool here)

- Standards: `Updater` is a boundary like the `gh` program, passed into the server and absent
  where there is nothing to start. The Version section moved out of `SettingsPage` into its own
  file, since it now holds state, polling and an action. Progress is shadcn's, drawn as the
  Meter is, with the motion tokens. The settings screenshot's mocked `/api/version` now returns
  every field the real one does (common rules: no mock drift).
- Spec: each criterion has a test. Update now with a newer main shows the new version; a
  failing update shows why and that it went back; a running Session keeps its pane through the
  restart; Storyboard 17 and the guide are updated, and this is the retro.

**Calls made without the Owner**

- Update now shows only on the Installed instance; a Dev checkout has no LaunchAgent to start.
- No confirmation: an Update that fails goes back (principle 9).
- During the restart the Host-lost notice shows as for any restart, rather than being hidden
  for an Update.
- The page doesn't load the new version's code after an Update. Neither does it after an
  hourly one.

**Findings that affect real use:** an open page keeps the old version's code after any Update
until it is loaded again. Recorded in the grill. It isn't filed, since nothing has been seen to
break from it.

**Did the UX drift?** Storyboard 17's step 3 gains Update now as designed here; its budget,
moves and branches say so.

**Did the docs drift?** The guide's Updates section and setup's Afterwards said updating now
needs the Host's shell. Both now name Update now, and the k-factory screenshot shows it.
