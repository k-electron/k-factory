# 57. Skills setup writes only what a repo is missing, and the flow names nothing of k-factory's

Ticket 531, under #526; grill `docs/grills/2026-12-14-any-project.md`. The Owner: "And of
course I will use k-factory to develop other projects as well". Any repo, fresh or with
history, becomes a Workspace and runs the same Pipeline, so Skills setup has to bring a repo to
what the skills read without spoiling what the repo already has.

## Decision

- **k-factory writes what needs no question, before the skill runs.** When the Owner taps
  **Set up**, and before `/setup-matt-pocock-skills` is typed into its Session:
  - an `AGENTS.md`, named for the folder, when the repo has neither `AGENTS.md` nor
    `CLAUDE.md`. The skill edits whichever is there and stops to ask when neither is; k-factory
    answers with `AGENTS.md`, the file every coding agent reads.
  - the five triage labels of the skill's default vocabulary (`needs-triage`, `needs-info`,
    `ready-for-agent`, `ready-for-human`, `wontfix`), each one the repo's GitHub lacks, unless
    the repo's `docs/agents/triage-labels.md` already names its labels.
- **Everything else is the skill's, after the Owner confirms in the terminal:** the issue
  tracker, the label names, the domain docs, and the `## Agent skills` section.
- **Nothing is written over.** An existing agent file is never touched, a label the repo has
  keeps its colour and description, and the repo's glossary, ADRs, CI and code are left alone.
- **A label that can't be made doesn't stop setup.** In a folder with no GitHub repo yet the
  Session still opens; the skill wires the remote up and makes the labels it lacks.
- **The generic flow names nothing of k-factory's own.** No Stage Prompt, Return Prompt, Route,
  Flow, setup command or template names k-factory's principles, Storyboards, design language,
  roadmap, its `type:` or `phase:` labels, or k-factory or the Owner; `test/generic-flow.test.ts`
  fails if one does. k-factory's own rules stay in its own repo's agent files.

## Considered Options

- **Leave it all to the skill.** It already makes labels when `triage` is installed, but it
  stops to ask which agent file to create, and a repo without the triage skill gets no labels
  for the Triage Flow.
- **Write k-factory's own `docs/agents/` into every repo.** Fast, but it would carry k-factory's
  labels and rules into projects that aren't k-factory, and write over a repo's choices.
- **Make the labels when the Workspace is created.** Earlier, but a Workspace is also made for a
  folder the Owner only wants to look at; setup is when the Owner says the repo takes the flow.

## Consequences

- A fresh repo's first Session finds an `AGENTS.md` it didn't ask for; it is short and the skill
  fills it.
- A repo that uses other triage label names but hasn't written the labels doc gets the five
  defaults beside its own; the skill's question on labels is where to say so.
