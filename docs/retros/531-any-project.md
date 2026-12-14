# Retro: ticket 531, any other project becomes a Workspace with the same flow, and nothing k-factory-specific (this PR)

**Went well**

- The flow was already generic: no Stage Prompt named a file or rule of k-factory's. The work
  was making that a check rather than a fact, and settling what Skills setup may write into a
  repo it doesn't own.
- The stand-in GitHub already kept labels, issues and pull requests, so a fresh repo and an
  existing one could each be walked from Skills setup to a merged PR on the real server.

**Went badly**

- The first walk read `skillsSetup` from the create answer, which doesn't carry it; the state
  does. A test fix, no code change.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the new IssueSync method had landed between `enqueue` and its doc comment, and
  the setup route had two comments stacked; both fixed. Kept as is (judgement call): the
  `AGENTS.md` is written in `Sessions`, not the route, because only the opening knows the folder
  is there and the command not yet typed.
- Spec: each acceptance criterion has its check. Call: a repo with its own `CLAUDE.md` gets no
  `AGENTS.md` beside it, as the skill itself never creates one file when the other is there.
  Call: "e2e with the stand-in GitHub" is the harness on the real server, not Playwright, since
  no page changes.

**UX drift:** none; no page changes.

**Way through:** no step changes. Set up opens the same Session; the repo has more in it when
it does.

**Did the docs drift?** The guide gains `onboard.md`; first day, the glossary's Skills setup and
the README say what Set up writes; ADR 0057 records it. The branch and worktree go with the
merge.

**Change**

- When a rule is "nothing project-specific here", write the words it means into a test, with a
  case that shows the test can fail.
