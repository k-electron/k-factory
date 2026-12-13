# 53. k-factory is checked against a pinned Claude Code in CI, from one list of what it relies on

Amends ADR 0051: the blast-radius plan picks one more job. Amended by ADR 0054 (Sessions run the Owner's own Claude Code). Spec #410, grill `docs/grills/2026-12-13-claude-code-pin.md`, issue #388. Every Session rests on
what the real Claude Code accepts (ADRs 0006, 0020, 0027, 0037), but every test drives the
stand-in `claude`, and nothing told the build when the stand-in accepted something the real
program doesn't. #2 still listed `--advisor` as unchecked on the Host.

## Decision

- **One list, one pin.** `src/server/claude-code.ts` names the **Pinned Claude Code** release
  and every input k-factory relies on: the launch flags, the keys of `--settings`, the hook
  events and their matchers, the variables the launcher sets, and the skills the default Stage
  prompts type. The pin is Claude Code's `stable` channel when pinned, at least three days old,
  as pnpm's `minimumReleaseAge` asks of packages.
- **The list can't fall behind the code.** A unit test fails when `claudeCommand` passes, or a
  default Stage prompt types, anything the list lacks, and when the list names anything they
  don't use.
- **The stand-in keeps to the list.** It ends with Claude Code's own `error: unknown option` on a
  flag outside it and refuses to fire an unlisted hook event, so no test passes on an input the
  real program would refuse.
- **CI checks the list against the real program, with no account.** The `claude-code` job of
  `ci.yml` installs the pinned package with the checkout's own npm into the runner's temp folder
  and, with an empty home, no secret and every `ANTHROPIC_` variable cleared:
  - runs each launch flag, with every value k-factory can give it, in print mode: Claude Code
    reads its flags before it looks for an account, so a flag it doesn't know ends it with
    `error: unknown option`;
  - searches the installed program's code for each settings key, hook event, matcher and
    variable, since Claude Code ignores unknown settings and variables and no run could show
    one missing;
  - installs Matt Pocock's plugin with the pinned Claude Code and finds each Stage skill in it;
  - runs a made-up name through each of these, which must come back missing, so a pass means
    the check could have seen a gap.

  The check refuses to run outside GitHub Actions, so it never installs or runs the real program
  on a build box.
- **It runs by blast radius** (ADR 0051): on a pull request only when the change touches the list
  and pin, the check's scripts or the CI workflow (the plan's `claude-code` output); on every run
  on `main` and by hand. The gate's `check` job needs it.
- **A bump is a pull request** that changes the pin's one line; the check runs on it.

## Considered Options

- **Pin it in `package.json`.** Every checkout, the build box's included, and every CI job would
  download Claude Code, and the build box must never run it.
- **Sign in with a key in CI** to check skills and status lines in a real conversation. It needs
  a secret and spends tokens; the issue asked to avoid both where it can.
- **Read Claude Code's published docs or settings schema.** They follow the newest release, not
  the pinned one.
- **Install and run the pinned Claude Code on the Host** (setup installs it, updates move to it).
  It would replace the Owner's own, self-updating Claude Code in every Session; left to the
  Owner, issue #414. The Owner chose the Host's own Claude Code, with no warning when it is
  newer (ADR 0054): `k-factory install` and `status` name the Host's version beside the pin.

## Consequences

- A launch that adds a flag, setting, hook, variable or skill has to add it to the list, which
  runs the real check on that PR.
- The searches prove a name is in the program, not that it still means what k-factory expects;
  that a bare `/grill-with-docs` reaches the plugin skill still needs a conversation, on the
  Host (#2).
- The plugin is not pinned: a change upstream can fail the check on a run of `main`.
- The Host may run a newer Claude Code than the one checked.
