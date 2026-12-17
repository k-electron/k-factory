# Onboard a project

Any repo on the Host can be a Workspace and run the same Pipeline as any other: a fresh one
you just made with `git init`, or one with years of history. Nothing in the Stages' Prompts is
tied to one project.

## Make it a Workspace

1. On Home, tap **New Workspace**, pick the repo's folder and tap **Create** (see
   [first day](first-day.md#add-a-workspace)).
2. If the repo has no GitHub remote yet, the Workspace works on the Host alone until it has
   one: Skills setup's first question wires it up.

## Run Skills setup

<p>
  <img alt="The beta Workspace's board on a phone, with the offer to set up Matt's skills for this repo, its Set up and Not now buttons, in the spotlight" src="../screenshots/skills-setup-phone-light.png" width="250">
  <img alt="The beta Workspace's board on a desktop, with the offer to set up Matt's skills for this repo, its Set up and Not now buttons, in the spotlight" src="../screenshots/skills-setup-desktop-light.png" width="500">
</p>

Tap **Set up** on the board's notice. Before the Session opens, k-factory writes what needs no
question, and only what is missing:

- an `AGENTS.md`, named for the folder, when the repo has neither `AGENTS.md` nor `CLAUDE.md`;
- the five triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`,
  `wontfix`) the repo's GitHub lacks, unless its `docs/agents/triage-labels.md` names its own.

Then send `/setup-matt-pocock-skills` in the Session and answer its questions: where issues are
tracked, which label names to use, where the glossary and ADRs live. It adds an
`## Agent skills` section to the repo's agent file and writes `docs/agents/`.

What the repo already has stays as it is: its `CLAUDE.md` or `AGENTS.md`, its labels and their
colours, its glossary, ADRs, CI and code. The skill edits an agent file only after you confirm
its draft in the terminal.

## Then the same flow

Add an Idea, start it on a Flow and move it along as in [steer](steer.md). Each Stage's Session
runs in the repo's own folder, reads the repo's own agent file and docs, and opens its Issues
and pull requests on the repo's own GitHub. When the pull request that closes the Idea's Issue
merges, the Idea's sheet shows it.

Rules of your own for the agents (how to run the tests, what to keep out) go in the repo's
`AGENTS.md` or `CLAUDE.md`, where every Session reads them.
