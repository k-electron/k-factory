# 65. CI runs on Linux runners only

ADR 0051 put the Host's own steps on a `macos-latest` runner (ticket 389): install, update,
rollback and uninstall by `docs/setup.md`, and between them k-factory's own repo developed from
a Session (ticket 527). That runner came late or not at all, and turned runs red with no step
run (#608). The Owner, Dec 15: "Ok can we pivot our GitHub ci to be OS-agnostic? There really
shouldn't be any Mac specific dependencies", "That way we can use the Linux runners", and
"Don't over engineer. Be pragmatic." (#676)

## Considered Options

- **Keep the macOS runner.** Dropped: the Owner asked for none, and #608 kept failing runs.
- **Run install, update and uninstall on Linux under systemd.** Dropped: k-factory installs
  through launchd's LaunchAgents and `~/Library`, so a Linux service would test code the Owner
  never runs, and build a second installer to do it.
- **Move what isn't Mac-specific to Linux; leave what only the Owner's Mac can run to that Mac.**
  Chosen.

## Decision (#676)

- Every job runs on `ubuntu-latest`, with tmux from apt. No job uses `brew` or a macOS runner.
- The `host` job ("Host") starts the server from the built checkout as the Installed instance and
  runs the Workspace check there (`scripts/ci-host.sh`): a fresh clone's Session bootstraps,
  runs `pnpm check` and one browser spec, makes a worktree and pushes through the pre-push hook,
  and the server answers throughout. The plan picks it from `HOST_FILES`; `check` counts it.
- Install, update, rollback and uninstall leave GitHub CI. Their logic keeps its unit tests
  (`install-lib`, `update-lib`), install builds and runs the tests on the Mac before it loads
  anything, and `scripts/k-factory status` is the check after install (`docs/setup.md`).

## Consequences

- No run waits on a macOS runner, so #608's case no longer happens.
- A change that breaks launchd's part of install or update shows on the Owner's Mac, at install
  or in Settings' Version after an hourly update, not in CI. An update that doesn't answer still
  goes back by itself (ADR 0052).
- Whether the browser tests pass on a Mac (#623) is now checked only on the Owner's Mac.

**Later**: ADR 0067 lets the Host be a Linux machine too, installed under systemd user units.
