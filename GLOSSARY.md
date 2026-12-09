# Glossary

- **Owner**: the one person k-factory serves, signed in to the tailnet. The only login admitted.
- **Host**: the owner's Mac (a Mac mini) where k-factory, tmux and every Session run.
- **Workspace**: a project folder on the Host, with its Ideas and its overrides. One per folder.
- **Idea**: something the owner wants built: a title, notes, and later an issue. It sits in the Idea queue or at one Stage.
- **Idea queue**: a Workspace's Ideas that are not on the Pipeline yet.
- **Pipeline**: the ordered Stages an Idea moves through. One global Pipeline for now.
- **Stage**: one step of the Pipeline (Grill, Spec, Tickets, Build, Review, Done), with its prompt template, Session policy and Launch options.
- **Prompt**: the text fired into a Session. Rendered from the Stage's template with the Idea's `{{title}}`, `{{notes}}` and `{{issue}}`, and editable before firing.
- **Session policy**: whether a Stage starts a fresh agent (`fresh`) or carries on the Idea's last Session (`continue`).
- **Launch options**: model, effort and advisor model for a new Claude Code process.
- **Override**: a Workspace's own value for one Launch option of one Stage. Unset means the global value.
- **Session**: one Claude Code TUI process in tmux for an Idea, with its Claude conversation. Running or not is read from tmux, never stored.
- **Instance**: a running k-factory. _Dev_ runs from a checkout (port 7790, tmux socket `k-factory-dev`, data in `.data/`); _Installed_ is the one on the Host (port 7780, socket `k-factory`).
