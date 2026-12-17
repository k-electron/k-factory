# Vision

k-factory is a visual orchestrator for building software with Claude. It runs on the owner's
own machine, a Mac or Linux, is reached over Tailscale from a phone first, and drives the Claude Code TUI through
the software development lifecycle. The owner's own words are in the [appendix](#appendix-the-owners-words);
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

## Appendix: the owner's words

The owner's messages that set this vision, verbatim.

> Ok, so first let's get some principles set along the way. 1. You'll build this autonomously using my GitHub in a new repo and you'll manage the roadmap yourself. I'll just drop in feedback and feature requests to you. 2. Everything should only be accessible via Tailscale. No other mechanisms. 3. Based on your instructions I'll do a one time setup on my Mac mini so that i can use the product, but then my hope is that it auto updates or some lightweight manual update. 4. You must use Matt pococks software development process and skills to do this via GitHub issues. 5. You'll use dependabot, google osv scanner, in your GitHub ci pipeline. 6. You'll try to build and test locally more and use GitHub ci/cd on more project lever branch mergers to make sure we aren't being inefficient in your use of GitHub ci. 7. You'll use k-bench for a lot of the implementation details and ideas and also understand its history to learn about what problems I've run into as a user and tried to solve in what way. 8. The actual harness executing on software generation in the factory will be Claude code tui. what principles am i missing?

> Naah, i think I've gotten them covered. Matt pococks skills covers all this so if your builder uses them effectively, then we're all set. Maybe just one more, is build for mobile-web as the primary use case, and tablet/desktop web as the secondary use case, and don't bother with things beyond that. Summarize my principles back for me.

> Oh maybe 1 more: the build environment should be well encapsulated. Imagine something like venv. Not venv itself, but something like that. the deployable binary should also not have a huge impact on the host machine.

> Well, if its python based, it could be venv.. so don't exclude venv.

> Obviously, just like k-bench, some host dependencies are needed like tmux and tailscale

> First add two more principles: 11. All us must use shadcn/ui components that are appropriate for the problem being solved. Handrolled components should be very rare and only if the need warrants it and must still be style compliant with shadcn. Non component based ui should likely not exist. 12. Xterm.js and tmux are the likely products to use underneath. Ok cool. So high level what I want is a visual orchestrator. I open 'workspaces'. Workspaces have an 'idea queue' where i can throw ideas. I can then move an idea onto a visualized state machine of the sdlc process. Move it to various stages. Keep track of all that state. At any point, open up the 'terminal' that will 'execute' or 'build' and its all setup to be on the right folder and automatically has the right issue preloaded and state specific prompting that i can then fire off, or edit if i want before firing off. There might also be states that require back and forth. Grilling is a good example. When we kick of grilling, now i want to talk back and forth with the agent until we are done, and then i move the idea to to-spec. That might have its own back and forth. Some states need continuation of the session, some others will start a fresh agent. Different states might be handled by different models, effort, advisor model etc. there needs to be good defaults and we can iterate on them, and then also the ability to make edits to the configuration on a per workspace basis and also edit the system wide config. Obviously running sessions aren't impacted, but future sessions would be once future session is opened either manually or due to a state transition that warranted a fresh session.

> Regarding your summarization, i also want per workspace customizations.

> Maybe not initially on stages and prompts per workspace, but maybe eventually. Obviously i should be able to change all that on the global level.

> i kinda rambled, so proper organization is ok
