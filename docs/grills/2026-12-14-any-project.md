# Grill: any other project becomes a Workspace with the same flow (ticket 531)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, VISION.md, PRINCIPLES.md, ADRs 0005, 0013, 0031 and
0056, Matt Pocock's `/setup-matt-pocock-skills` skill and the code on `main`. The calls the agent
made are marked **(call)**.

## The ticket's question

> Starts with a grill on what Skills setup writes into another repo and what it leaves alone.

The Owner: "And of course I will use k-factory to develop other projects as well".

## Questions and answers

1. **What does a repo need before the Pipeline's Prompts work in it?** What
   `/setup-matt-pocock-skills` writes: an `## Agent skills` section in `CLAUDE.md` or
   `AGENTS.md`, and `docs/agents/` (the issue tracker, the triage labels, the domain docs).
   The skills then read those, and `/triage` applies the five triage labels on the repo's
   issues. Nothing else in the Stages' Prompts names a file in the repo.
2. **Who writes it: k-factory or the skill?** **(call)** Both, each what it can do without
   asking. The skill stays the one that asks: it confirms the issue tracker and the label
   names in the terminal and writes `docs/agents/`. k-factory, when the Owner taps **Set up**,
   first writes the two things that need no question, so the skill finds them there and
   doesn't stop on them.
3. **Which two?** An `AGENTS.md` when the repo has neither `AGENTS.md` nor `CLAUDE.md`: the
   skill edits whichever is there and, when neither is, stops to ask which to create; k-factory
   answers that up front with `AGENTS.md`, the file every coding agent reads, as k-factory's own
   repo does. And the five triage labels (`needs-triage`, `needs-info`, `ready-for-agent`,
   `ready-for-human`, `wontfix`) on the repo's GitHub, each one the repo lacks.
4. **What does it leave alone?** **(call)** Everything that is there. An existing `AGENTS.md`
   or `CLAUDE.md` is never written, not even appended to: the skill edits it, after the Owner
   confirms in the terminal. A label the repo has keeps its colour and description. A repo
   whose `docs/agents/triage-labels.md` already names its labels gets no labels from k-factory,
   since it chose other names. GLOSSARY.md, ADRs, CI, branches and code are not touched.
5. **And a fresh repo with no GitHub remote yet?** The `AGENTS.md` is written; the labels
   can't be, and that doesn't stop setup. The skill's first question wires the remote up and
   makes the labels it lacks itself. The Workspace stays local-only until then, as any folder
   without a GitHub repo does (#88).
6. **What is k-factory-specific, and how is it kept out?** k-factory's principles, Storyboards,
   design language, UX principles, roadmap and its dashboard, its `type:` and `phase:` labels,
   and the words "k-factory" and "the Owner" in a Prompt. **(call)** A unit test reads every
   Stage the Pipeline can start with (the defaults, the first install's and the Implement
   Stage), each Prompt and Return Prompt, Skills setup's command, the `AGENTS.md` template and
   the triage labels, and fails on any of those words. k-factory's own repo keeps its rules in
   its own `AGENTS.md`, `CLAUDE.md` and `docs/agents/`, which the skills read there and nowhere
   else.
7. **Does the Owner see a change?** **(call)** No new control: the notice, Set up and the
   Session are as they were. What changes is what is in the folder and on GitHub when the
   Session opens. The guide gains a page on onboarding a project.
8. **How is "reaches a merged PR" checked?** **(call)** An end-to-end test on the real server
   with the stand-in Claude Code and the stand-in GitHub, for a fresh empty repo and an existing
   one: Skills setup, an Idea, every Stage of the Grill Flow by its Routes, a merged PR that
   closes the Idea's Issue, and the Idea Done with that PR. Playwright adds nothing here: no
   page changes.
9. **When the labels can't be made?** Setup still opens; the failure is logged on the Host.
   The skill makes the labels it lacks once it runs, so a refused label is not a dead end.
10. **An ADR?** **(call)** Yes, ADR 0057: what Skills setup writes into a repo, and that it
    writes only what is missing.
