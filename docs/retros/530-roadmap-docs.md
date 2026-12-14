# Retro: ticket 530, the Owner can run the roadmap: AGENTS.md, a builders guide and the triage labels in the repo (this PR)

**Went well**

- The rules already existed, in notes kept outside the repo and in the habits of the builders;
  writing them down was mostly taking out what named a machine and keeping what any Session
  needs: how to file and link an issue, how the order is kept, how work runs in parallel.
- A test ties the labels doc to the order: every `type:` and phase the order uses must be in the
  doc, so a new kind of work can't go on the roadmap without being explained.

**Went badly**

- Two labels on GitHub had no description (`spec`, `adr`), and one of them is on no issue. The
  doc says so rather than guessing a meaning.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the guide names no machine, person or host, and points to `AGENTS.md` for the
  working rules rather than repeating them.
- Spec: the three docs exist and agree with the labels on GitHub (read from the API for this
  PR); every `phase:post-handoff` item is in `ROADMAP.md`'s After the handoff and the order.

**UX drift:** none; no page changes.

**Way through:** no step changes.

**Did the docs drift?** `AGENTS.md`, `CLAUDE.md`, `docs/agents/triage-labels.md` and the new
`docs/agents/builders.md` are the change. The branch and worktree go with the merge.

**Change**

- Working rules that live outside the repo get a home in it the first time a second person needs
  them.
