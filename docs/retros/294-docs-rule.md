# Retro: ticket 294, the docs rule reaches every step, from the grill to the retro (this PR)

**Went well**

- `docs/agents/ux.md` gave the shape: one page, a section per step, pointed at from CLAUDE.md,
  AGENTS.md and CONTRIBUTING.md. A unit test holds that wiring, so a later edit that drops a
  step or a pointer fails `pnpm check`.
- The branch waited a day while the grill, the docs checks (#295) and the PR gate (ADR 0051)
  merged; merging `main` in showed which of its promises had come true, and the Checks section
  now names the tests that exist instead of the tickets that would add them.

**Went badly**

- The branch sat built and unpushed overnight. Work that waits locally is invisible to the
  Owner and to the other tracks, and the Checks section went stale on the branch before it
  reached `main`: the drift this rule is meant to stop.

**What review found:** the Checks section still described #295's checks as future work, and
gave no hint where a new placeholder goes; both fixed. The Merge section goes past the ticket's
seven steps, but carries the Owner's in-tandem rule for branches from the same ADR, so it stays.

**UX drift:** none; no screen changes.

**Did the docs drift?** Yes, on this branch: see Went badly. Nothing a machine could catch.

**Change**

- A finished branch is pushed and its PR opened the same day, even if the gate has to wait.
