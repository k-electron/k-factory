# First day

From the address [setup](../setup.md) prints to your first Grill: open k-factory on your phone,
add a Workspace, set up Matt Pocock's skills, add an Idea and start it.

## Open it on your phone

1. On a phone signed in to your tailnet, open the address install printed, like
   `https://<your-host>.<tailnet>.ts.net:8443/`. Only your tailnet login gets in
   ([ADR 0002](../adr/0002-tailnet-only-access.md)).
2. On an iPhone, tap Share, then **Add to Home Screen**. k-factory then opens full screen from
   its icon, like an app.

You land on **Home**, which opens on what needs you across your Workspaces, then lists them.
On the first day it has none: tap **New Workspace**. Once you have some, **New Workspace** sits
under their cards.

## Add a Workspace

<p>
  <img alt="The New Workspace sheet on a phone: the folder picker at Home, projects, gamma, the Name field saying gamma, and Create “gamma” in the spotlight" src="../screenshots/new-workspace-phone-light.png" width="250">
  <img alt="The New Workspace sheet on a desktop: the folder picker at Home, projects, gamma, the Name field saying gamma, and Create “gamma” in the spotlight" src="../screenshots/new-workspace-desktop-light.png" width="500">
</p>

A Workspace is a project folder in your home folder on the Host, with its Ideas.

1. The **New Workspace** sheet opens at your home folder. Tap a folder to go into it; the one
   shown at the end of the path is the one picked. A long list fades at its foot while more
   folders are below. **Filter** narrows a long list, a folder that is a git repo has the
   branching folder icon, and a folder that is already a Workspace says so.
2. **Name** fills in with the folder's name. Change it if you like.
3. Tap **Create**, which names the Workspace it makes, such as **Create “gamma”**. A folder
   that isn't a git repo can still be one, and a line under Create says so: Issues need a repo.
   Its board opens. The phone's Back from it comes Home; Back while the sheet is open closes it.

## Set up Matt Pocock's skills

<p>
  <img alt="The beta Workspace's board on a phone, with the offer to set up Matt's skills for this repo, its Set up and Not now buttons, in the spotlight" src="../screenshots/skills-setup-phone-light.png" width="250">
  <img alt="The beta Workspace's board on a desktop, with the offer to set up Matt's skills for this repo, its Set up and Not now buttons, in the spotlight" src="../screenshots/skills-setup-desktop-light.png" width="500">
</p>

The Stages' Prompts use Matt Pocock's skills, and each repo needs their config once
([Skills setup](../../GLOSSARY.md)).

1. Under the board's top bar, a notice offers **Set up Matt's skills for this repo**. Tap
   **Set up**. While it starts, a spinner shows on it; while the Host can't be reached, Set up
   and **Not now** say they wait for it.
2. A Session opens in the Workspace's folder with `/setup-matt-pocock-skills` typed in. Send it
   (the Enter key, ↵, under the terminal) and answer its few questions there. Before it opens,
   k-factory writes an `AGENTS.md` if the repo has no agent file and makes the triage labels
   the repo lacks, and nothing else ([onboard a project](onboard.md)).
3. Back on the board while it runs, the notice says **Skills setup is running**, and **Open
   Session** goes back to it. Once it has written its config, the notice goes and Workspace
   settings says **Matt's skills: set up**. **Not now** hides the offer on every Device; the
   Workspace settings sheet still offers it.

If the notice doesn't show, the skills plugin isn't installed on the Host: see
[setup](../setup.md#matt-pococks-skills). A repo already set up, k-factory's own
among them, shows no notice: its Workspace settings say **Matt's skills: set up**.

## Add an Idea

1. Back on the board, type a title in **Drop an Idea…** and tap **+**.
2. The Idea joins the **Idea queue**, and an Issue is opened for it in the Workspace's repo on
   GitHub.

## Pick a Flow and start

<p>
  <img alt="The Offline drafts sheet on a phone in the Idea queue: its Flow picker reads Grill, and the Start Grill button is in the spotlight" src="../screenshots/idea-start-phone-light.png" width="250">
  <img alt="The Offline drafts sheet on a desktop in the Idea queue: its Flow picker reads Grill, and the Start Grill button is in the spotlight" src="../screenshots/idea-start-desktop-light.png" width="500">
</p>

1. Tap the Idea in the Idea queue, beside **Drop an Idea…**. Its sheet opens.
2. **Flow** says which of Matt Pocock's flows it runs, and the line under it when to pick it.
   Grill is where most Ideas start; open the picker to see each Flow's line.
3. Tap **Start Grill** (it names the Flow you picked). The Idea moves to the Flow's first Stage,
   and its Session opens in the TUI view: the real Claude Code, in tmux in the Workspace's
   folder, with the Stage's Prompt typed in and not sent.

## Send the Grill's Prompt

<p>
  <img alt="A new Session's TUI view on a phone, with the Stage's Prompt typed into Claude Code and not yet sent; the spotlight is on the Enter key, or on the terminal on a desktop" src="../screenshots/send-prompt-phone-light.png" width="250">
  <img alt="A new Session's TUI view on a desktop, with the Stage's Prompt typed into Claude Code and not yet sent; the spotlight is on the Enter key, or on the terminal on a desktop" src="../screenshots/send-prompt-desktop-light.png" width="500">
</p>

1. Read the Prompt. Edit it if you want to add something: tap the terminal to bring up the
   keyboard.
2. Tap ↵ to send it. Claude Code starts grilling you on the Idea, one question at a time.
3. Answer each question as [Answer](answer.md) shows. You can leave at any point: the Session
   keeps running on the Host, and [Check](check.md) shows when it needs you again.
