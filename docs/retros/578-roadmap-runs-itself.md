# Retro: ticket 578, the roadmap dashboard runs by itself on the Mac and from each build box's clone (this PR)

**Went well**

- Install, a hook call and uninstall were run for real on a build box, in a throwaway home
  folder so this box's own Claude Code settings were never touched: the settings came back
  byte for byte, the watcher stopped, and a shared data folder was left alone.
- The Mac half, which only launchd can run, is checked where launchd is: the macOS Host job now
  installs the dashboard from the app's checkout, checks both LaunchAgents, the page and its
  tailnet entry, and that `k-factory uninstall` leaves none of it.

**Went badly**

- The repo's private-text test caught two made-up account paths in the new tests,
  after they were written; `/Users/owner` and `/home/owner` are the repo's placeholders.
- A first version of uninstall deleted the `KF_ROADMAP_DIR` folder too. On a build box that is
  the shared folder every box writes and the cloud page reads, so uninstalling one box would have
  blanked the cloud dashboard. It now deletes only the dashboard's own folders.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the hook command quotes the Node and script paths (Application Support has a
  space); a settings file that can't be read is left as it is; settings that held only the
  dashboard's hooks are removed rather than left as `{}`; the hook catches everything so a tool
  is never stopped. A second read, after main moved, found that a watcher pid left from before a
  reboot could name another process, which uninstall would then kill; the watcher now counts only
  while that pid is still `roadmap watch` (Red, then Green).
- Spec: refresh every minute, page always on, both through a restart; hooks in and out; uninstall
  takes the agents, the tailnet entry, the hooks and the data. The guide on opening the dashboard
  and on each view is the builders guide, since the dashboard is a development tool (grill for
  #532); the build boxes moving to their clone and the shared folder's removal wait on the Mac
  dashboard being up (#532's rules), tracked on their own.

**UX drift:** none in the page.

**Way through:** no step changes.

**Did the docs drift?** CONTRIBUTING, the builders guide's dashboard section and setup.md's
Remove line now say what install, uninstall and k-factory uninstall do.

**Change**

- Before writing tests with paths or hosts, look up the repo's placeholders
  (`test/public-text.test.ts`).
