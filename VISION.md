# Vision

k-factory is a visual orchestrator for building software with Claude. It runs on the owner's
own machine, a Mac or Linux, is reached over Tailscale from a phone first, and drives the Claude Code TUI through
the software development lifecycle. A summary of the owner's messages is in the [appendix](#appendix-the-owners-messages-summarized);
this page organises them by topic.

## Workspaces and the Idea queue

- The owner opens **Workspaces**, one per project folder.
- Each Workspace has an **Idea queue** where the owner can throw ideas at any time.

## The Pipeline

- An Idea moves from the Idea queue onto a visualised state machine of the SDLC: the **Pipeline**.
- The owner moves it through the **Stages**, and k-factory keeps track of all of that state.
- The Stages follow Matt Pocock's process: grill, spec, tickets, build, review.

## The terminal

- At any point the owner can open the terminal that executes or builds.
- It is already set up: in the right folder, with the right issue preloaded, and with a prompt for the Stage.
- The owner can fire that prompt as it is, or edit it first.

## Sessions: back and forth, continue or fresh

- Some Stages need back and forth. Grilling is the example: the owner talks with the agent until they're done, then moves the Idea on to the spec, which may have its own back and forth.
- Some Stages continue the Session already running; others start a fresh agent.

## Configuration

- Each Stage can use a different model, effort and advisor model.
- There are good defaults, to iterate on together.
- The system-wide configuration is editable, and so are the Stages and their prompts.
- Each Workspace can override the configuration (model, effort, advisor) for itself.
- Per-Workspace Stages and prompts are maybe not for the start, but maybe eventually.
- A change never touches a running Session. It applies to the next Session opened, whether opened by hand or by a move to a Stage that starts a fresh one.

## How it is built

See [PRINCIPLES.md](PRINCIPLES.md). In short: Claude builds it and owns the roadmap, it is
reachable only on the tailnet, it installs once and then updates itself, and the harness
that writes the software is the Claude Code TUI in tmux.

## Appendix: the owner's messages, summarized

The owner's messages that set this vision, each summarized.

- He first asked to set principles along the way, then listed eight: (1) the builder works autonomously in a new repo on his GitHub and manages the roadmap itself, while he only sends feedback and feature requests; (2) everything is reachable only through Tailscale, with no other access mechanism; (3) he does a one-time setup on his Mac mini from the builder's instructions so he can use the product, after which he hopes it updates itself or needs only a lightweight manual update; (4) the builder must follow Matt Pocock's software development process and skills, run through GitHub issues; (5) the GitHub CI pipeline uses Dependabot and Google OSV Scanner; (6) build and test locally more, and use GitHub CI/CD mainly on project-level branch merges, so GitHub CI is not used wastefully; (7) lean on k-bench for many implementation details and ideas, and study its history to learn which problems he hit as a user and how he tried to solve them; (8) the harness that actually generates software in the factory is the Claude Code TUI. He then asked which principles he was missing.

- He felt the list was complete, since Matt Pocock's skills cover the rest if the builder uses them well. He added one more: mobile web is the primary use case, tablet and desktop web the secondary one, and nothing beyond those is worth building for. He asked for his principles to be summarized back to him.

- He added another: the build environment should be well encapsulated, in the spirit of something like venv (not necessarily venv itself), and the deployable binary should have only a small footprint on the host machine.

- He clarified that venv is not ruled out: if the stack is Python-based, venv itself is fine.

- He noted that, as with k-bench, some host dependencies such as tmux and Tailscale are expected and acceptable.

- He added two more principles. (11) All UI must use shadcn/ui components suited to the problem at hand; hand-built components should be very rare, used only when the need justifies it, and must still follow shadcn styling; UI not built from components should essentially not exist. (12) xterm.js and tmux are the likely technologies underneath. He then described the product at a high level as a visual orchestrator. He opens workspaces. Each workspace has an idea queue where he can drop ideas. He can move an idea onto a visualized state machine of the SDLC process and move it between stages, and the app keeps track of all that state. At any point he can open the terminal that will execute or build the work, already set to the right folder, with the matching issue loaded in advance and a stage-specific prompt ready that he can send as is or edit first. Some states need back-and-forth conversation; grilling is the example: once grilling starts he talks with the agent until it is done, then moves the idea to to-spec, which may have its own back-and-forth. Some states continue the existing session while others start a fresh agent. Different states may use different models, effort levels, advisor models and so on. There should be good defaults to iterate on, plus the ability to edit the configuration per workspace and system-wide. Changes do not affect sessions already running, but apply to future sessions, whether opened by hand or by a state transition that calls for a fresh session.

- On the summary he was given, he added that he also wants customizations per workspace.

- Per-workspace stages and prompts need not come first, though they may come later; he should always be able to change all of that globally.

- He said his message wandered, so reorganizing it properly is fine.
