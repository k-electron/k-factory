# 54. Sessions run the Owner's own Claude Code; setup installs none and never warns about its version

Amends ADR 0053. Issue #414, decided by the Owner on 13 Dec 2026; grill
`docs/grills/2026-12-13-claude-code-pin.md`, question 11.

ADR 0053 pins one Claude Code release that CI checks k-factory against, and left to the Owner
whether setup should also install that release and run every Session with it. The question put
was: should setup install its own pinned copy of Claude Code, or should Sessions use the one
already on the Owner's Mac? The Owner's answer: option 2, with no warning needed.

## Decision

- **Sessions run the Claude Code already on the Host**, the Owner's own, which updates itself.
  The pin is only what CI checks against.
- **Setup installs no Claude Code of its own**, and updates never move the Host to the pin.
- **No warning when the Host's Claude Code is newer than the pin.** `k-factory install` and
  `status` name the Host's version beside the pinned one in one plain line, the same way whether
  they match or not, with no pointer to the docs; the update log says nothing about Claude Code.

## Considered Options

- **Install the pinned Claude Code in `.runtime/` and run Sessions with it.** Every Session would
  run the version CI checked, but Sessions would lag Claude Code by days or weeks, a new model
  or feature would wait for a pin bump, its updater would be off for that copy, and the Mac would
  hold a second Claude Code. The Owner chose against it.
- **Run the Owner's own, but warn when it's newer than the pin.** The Owner said no warning is
  necessary: a newer Claude Code is the normal case, and a line that flags it every day would be
  noise.

## Consequences

- Sessions get every Claude Code update at once. A newer Claude Code that drops an input
  k-factory relies on would break Sessions until the build catches up; the next bump of the pin
  runs the CI check (ADR 0053) and shows what moved.
- `status` still shows both versions, so when a Session won't start the clue is one command away.
