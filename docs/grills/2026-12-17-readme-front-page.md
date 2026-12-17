# Grill: the README as one front page

17 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. The ask, summarized: that the README felt odd overall because a single section had simply been wedged into it, and that it should be rethought as a whole and rebuilt so it works as the public-facing view: what the project is, how someone gets started using it, a closer look with more detail including a better architecture diagram and the day video, how to work with this repo, and finally what is still missing. The calls the agent made are marked **(call)**.

## Questions and answers

1. **What order?** The Owner's: what it is, getting started, a closer look, working on this repo.
   The licence stays last, and the three phone pictures stay under the one line, where a reader
   sees the app before reading about it.
2. **What does "what it is" say?** **(call)** Who it is for (one person who builds with Claude
   Code), the loop in three steps (drop an Idea, move it through the Stages, answer the real
   Claude Code at each), and what it is not: hosted, multi-user, or reachable off the tailnet.
   It says that Claude Code is the reader's own and that k-factory calls no model itself, since
   that is the first thing a stranger asks.
3. **What does getting started hold?** The requirements and setup's commands word for word, as
   the README's test asks, then the first three things to do once the address opens, with links
   to the guide's first day and to onboarding a repo with history.
4. **What is in the closer look?** The day's walkthroughs first, then what it does (each line
   pointing at its guide page), then how it works.
5. **What makes the architecture diagram better?** **(call)** It names the parts a reader meets:
   the web app on the Device, `tailscale serve`, the server on 127.0.0.1, its SQLite store, tmux
   and one Claude Code per Session in the Idea's worktree, Claude Code's transcripts and status
   line read back, GitHub Issues, and the hourly update. Four lines under it say what the
   diagram can't, each with its ADR: the board and GitHub agree, Sessions outlive the server,
   the Reading view is Claude Code's own transcript, and an update can't strand you.
6. **What does working on this repo hold?** How it is built (Matt's flow from Issues, the
   roadmap, AGENTS.md and PRINCIPLES.md), the four commands to develop, a map of the folders,
   how CI checks a pull request, and the documentation index. CONTRIBUTING.md keeps the detail.
7. **What else does a public README need?** **(call)** A **Status** section, honest that
   k-factory is young and hasn't yet run on a real Mac, so a reader sets expectations before
   installing. **Acknowledgements** for what it stands on. **Security** moves under the closer
   look, beside how it works. Left out, for the Owner to judge: a SECURITY.md with a private way
   to report a vulnerability, a changelog or releases (there are none: the Host follows main),
   a roadmap of what's coming in words for a stranger, and a contributors' code of conduct.

## Docs

- `README.md`: rewritten whole.
- `docs/agents/docs.md`: the README's sections, in order.
