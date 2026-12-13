# Grill: k-factory checks itself against the real Claude Code, at a pinned version (ADR 0053)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from issue #388, PRINCIPLES.md (3, 5, 6, 8 and 10), VISION.md, ADRs
0003, 0006, 0020, 0027, 0037 and 0051, issue #2, and the code on `main`. The calls the agent made
are marked **(call)**; the one decision left to the Owner is marked **(Owner)**.

## Why

Every Session feature rests on what the real Claude Code accepts, yet every test drives the
stand-in (`test/fixtures/fake-claude.mjs`), and #2 still lists `--advisor` as unchecked on the
Host. Nothing tells the build when the stand-in accepts something the real program doesn't.

## Questions and answers

1. **What does k-factory rely on Claude Code for, exactly?** What `claudeCommand` passes: the
   flags `--model`, `--effort`, `--advisor`, `--session-id`, `--resume` and `--settings`; in the
   settings, `hooks`, `viewMode` set to `focus` (ADR 0027) and `statusLine` (ADR 0037); the hook
   events of ADRs 0006 and 0020 with their matchers (`AskUserQuestion`, `ExitPlanMode`,
   `rate_limit`); the environment `CLAUDE_CODE_DISABLE_ADVISOR_TOOL` and
   `CLAUDE_CODE_NO_FLICKER`; and the skill each default Stage prompt types, such as
   `/grill-with-docs`. **(call)** `--settings`, the matchers and the environment join the issue's
   list: they are inputs the launch relies on just the same, and leaving them out would let them
   drift unseen.
2. **Where does that list live?** One module beside the launch code, with the pin in it, read by
   the launch's unit test, the stand-in and the CI check. **(call)** A unit test fails when
   `claudeCommand` passes a flag, settings key, hook event, matcher or variable the list lacks,
   or a default Stage prompt types a skill it lacks, so the list can't fall behind the code.
3. **Why not pin it in `package.json`?** `pnpm install` would then download Claude Code into every
   checkout, the build box's included, where it must never run, and on every CI job. **(call)**
   The pin is a constant in that module, and only the CI check installs it.
4. **Which version?** **(call)** Claude Code's `stable` channel at the time of pinning, at least
   three days old, as pnpm's `minimumReleaseAge` asks of every package: 2.1.332 today.
5. **What can be checked without an account?** Nothing here signs in or spends a token:
   - **Flags**: each launch flag, with every value k-factory can give it, runs in print mode with
     an empty home and no key. Claude Code reads its flags before it looks for an account, so a
     flag it doesn't know ends it at once with `error: unknown option`; a made-up flag must be
     turned away the same way, which proves the check can see a missing flag.
   - **Settings keys, hook events, matchers, variables**: Claude Code ignores what it doesn't
     know in its settings and environment, so no run can show one is missing. **(call)** The
     check searches the pinned program's own code for each name, a made-up name must be absent,
     and the record says plainly that this is a search, not a run.
   - **Skills**: the pinned Claude Code installs Matt Pocock's plugin into the empty home, and each
     skill the default Stages type must be in it. **(call)** Whether a bare `/grill-with-docs`
     then reaches it needs a conversation, which needs an account, so that one step stays on the
     Host's checklist (#2).
6. **Does CI need a secret?** No. The job gets no secret, runs with read-only permissions, and
   clears every `ANTHROPIC_` variable before each run.
7. **How is the job kept from running on every PR?** It is a job of CI, picked by the blast-radius
   plan (ADR 0051) only when a change touches the list and pin, the check's own scripts, or the
   CI workflow; every run on `main` and by hand runs it too, as the backstop. The unit test of
   question 2 makes any launch change that adds an input edit the list, so the job runs whenever
   it could matter. The gate's `check` job needs it.
8. **Where does CI install it?** With the checkout's own npm, into the runner's temp folder,
   never globally. **(call)** The check refuses to run anywhere but GitHub Actions, so it can
   never install or run the real program on a build box by accident.
9. **What does a version bump look like?** A pull request that changes the pin's one line. The
   plan picks the check for it, the check runs against the new version, and the PR merges when it
   passes. CONTRIBUTING and docs/setup.md say how. Dependabot can't see the pin, since it isn't a
   dependency; **(call)** moving it is the build's job, like any other ticket.
10. **How does the stand-in keep to the list?** It reads the same list: it ends with Claude Code's
    own `error: unknown option` for a flag outside it, and refuses to fire a hook event outside
    it. Its unit test launches it with each listed flag and with a made-up one.
11. **Does setup install the pinned Claude Code, and do updates move the Host to it?** The issue
    asks for it, but it would replace the Owner's own, self-updating Claude Code in every
    Session with one k-factory installs in `.runtime/` and moves only when the build bumps the
    pin: Sessions would lag Claude Code by days or weeks, a new model or feature would wait for
    a bump, and Claude Code's own updater would have to be turned off for it. That is a choice
    about what the Owner runs every day. **(Owner)** Left to the Owner (issue opened). Meanwhile,
    **(call)** setup, update and `k-factory status` read the pin and say which Claude Code the
    Host has, and that k-factory is checked against the pinned one when they differ; nothing on
    the Host changes.
    **Decided (13 Dec, #414):** the Owner answered option 2, with no warning needed: Sessions run
    the Claude Code already on the Mac, setup installs none, and nothing warns when it is newer
    than the pin (ADR 0054).
12. **What does the Owner see?** Nothing in the app. `k-factory install` and `status` name the
    Host's Claude Code version and the pinned one. (Since #414 the update log no longer notes
    when they differ, and the line doesn't warn.)

**UX:** nothing new on screen. **Docs:** CONTRIBUTING.md (how to move the pin), docs/setup.md
(what the pin means for the Host), ADR 0053, GLOSSARY.md (Pinned Claude Code), this record and a
retro.
