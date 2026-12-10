# 31. A Session can belong to a Workspace

The Owner asked k-factory to offer Matt Pocock's `/setup-matt-pocock-skills` when a Workspace hasn't had it (#196). Setup is a back-and-forth in Claude Code on the whole repo. It isn't an Idea: it has no Issue and no place on the Pipeline. Until now every Session belonged to an Idea.

## Decision

A Session belongs to an Idea or to a Workspace, never both. A **Workspace Session** runs in the Workspace's folder, has its own terminal page, and Exits and Closes like any Session. Idea-only things (the chip, History, Moves, the Return Prompt) ignore it. Skills setup is the first. Its launch is Opus in focus view, with the command typed and left for the Owner to send.

## Considered Options

- **A hidden Idea for setup.** It would open an Issue in a repo whose tracker isn't set up yet, and show an Idea that isn't one, against principle 10 (one model).
- **Run setup without a Session**, as a script. The skill asks questions and the Owner answers them in the terminal, so it needs a Claude Code TUI.
- **Ask the Owner to run it by hand.** It leaves the Owner to remember a command, against principle 22 (recognition over recall).

## Consequences

- The sessions table gets a Workspace owner beside the Idea one, with exactly one set; existing Sessions keep their Idea.
- Deleting a Workspace ends its Workspace Sessions, as it ends its Ideas' Sessions.
- Later Workspace-wide jobs, such as a repo-wide review, can reuse it.
