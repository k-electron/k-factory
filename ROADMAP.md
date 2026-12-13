# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Before the handoff** ends at the handoff goal, #526: the Owner develops k-factory with k-factory, from a Workspace on the Mac. In-flight pull requests come first, so nothing is left half built.
- **After the handoff** is the Owner's roadmap, labelled `phase:post-handoff`.
- **Parked** items wait on the Owner and are out of the active order.

Each issue carries one `type:` label and a `phase:` label. The roadmap dashboard reads the same order from `docs/roadmap/order.txt`; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated Dec 13, 2026.

## Before the handoff

| Rank | Issue | Type   | Phase       | Title                                                                                                           |
| ---: | ----- | ------ | ----------- | --------------------------------------------------------------------------------------------------------------- |
|    1 | #350  | ticket | pre-handoff | Home says what moved in each Workspace since you last looked                                                    |
|    2 | #476  | ticket | pre-handoff | No text under 12 px, one code-block style, the terminal's font from the token, and dialogs dim with one overlay |
|    3 | #503  | flake  | pre-handoff | A contrast check can screenshot outside the page when the page moves under it                                   |
|    4 | #182  | spec   | pre-handoff | Each colour means one thing                                                                                     |
|    5 | #391  | ticket | pre-handoff | The phone e2e suite also runs in WebKit with an iPhone profile                                                  |
|    6 | #508  | direct | pre-handoff | The Host's install and updates don't fetch OSV-Scanner, which only a development checkout runs                  |
|    7 | #259  | spec   | pre-handoff | A long Idea queue folds, so the Flows stay on the first screen and Add sits under the queue                     |
|    8 | #517  | ticket | pre-handoff | On a phone the Idea queue is one full-width well, Add under its chips                                           |
|    9 | #518  | ticket | pre-handoff | A long Idea queue folds to the newest five, remembered per Device                                               |
|   10 | #254  | ticket | pre-handoff | Move an Idea to any Stage from a list grouped by its Flow, so a switch of Flow is never a surprise              |
|   11 | #359  | ticket | pre-handoff | Settings opens in two tabs, Pipeline and k-factory, so Appearance and the Update are in the first screen        |
|   12 | #262  | ticket | pre-handoff | A Session's page names its Idea in full on a phone, with the view switch in thumb reach and in words            |
|   13 | #263  | ticket | pre-handoff | Close a running Session, open its Idea or Recover from the Session page, on a phone too                         |
|   14 | #373  | direct | pre-handoff | A control's edge reads at 3:1 on every shade, light and dark                                                    |
|   15 | #2    | chore  | pre-handoff | Check the first install on the Mac mini                                                                         |
|   16 | #389  | grill  | pre-handoff | Install, update, rollback and uninstall run on a macOS CI runner                                                |
|   17 | #527  | ticket | pre-handoff | k-factory's dev environment and scripts run from a k-factory Workspace on the Host                              |
|   18 | #528  | ticket | pre-handoff | The Stage prompts reach Matt Pocock's skills from the plugin in k-factory's own Workspace                       |
|   19 | #529  | direct | pre-handoff | CI and merging run from the Owner's own GitHub sign-in on the Mac                                               |
|   20 | #530  | direct | pre-handoff | The Owner can run the roadmap: AGENTS.md, a builders guide and the triage labels in the repo                    |
|   21 | #531  | ticket | pre-handoff | Any other project becomes a Workspace with the same flow, and nothing k-factory-specific                        |
|   22 | #532  | ticket | pre-handoff | The roadmap dashboard runs from the repo on the Owner's Mac                                                     |
|   23 | #493  | flake  | pre-handoff | The plan-reset meters test races its own 2-second window on a busy runner                                       |
|   24 | #522  | flake  | pre-handoff | Flaky check: the reduced-motion Staggered list reads no fades on GitHub's runner                                |
|   25 | #392  | grill  | pre-handoff | Keys typed after an iPhone sleeps aren't lost                                                                   |
|   26 | #533  | direct | pre-handoff | Handoff checklist: walk the handoff with the Owner on the Mac                                                   |
|   27 | #526  | map    | goal        | Handoff: the Owner develops k-factory with k-factory, from a Workspace on the Mac                               |

## After the handoff

| Rank | Issue | Type   | Phase        | Title                                                                                                       |
| ---: | ----- | ------ | ------------ | ----------------------------------------------------------------------------------------------------------- |
|   28 | #72   | direct | post-handoff | Drag the panel's width beside the terminal, kept per Device                                                 |
|   29 | #175  | ticket | post-handoff | Controls sized for the thumb, by pointer                                                                    |
|   30 | #184  | ticket | post-handoff | UI words follow the glossary and voice                                                                      |
|   31 | #191  | direct | post-handoff | Sheets and dialogs stay whole                                                                               |
|   32 | #192  | direct | post-handoff | Settings lists, folds and the theme move smoothly                                                           |
|   33 | #249  | direct | post-handoff | Pages cross over with their content rising into place                                                       |
|   34 | #238  | spec   | post-handoff | Spec: k-factory gets its pizzaz: decoration that sits inside Primer, light and dark                         |
|   35 | #260  | direct | post-handoff | Home's one loud control is opening a Workspace, and New Workspace is a quiet Add in the TopBar              |
|   36 | #261  | direct | post-handoff | New Workspace's Create button names the folder it will use                                                  |
|   37 | #354  | ticket | post-handoff | A Session shows whether Claude Code is working or has handed the turn back                                  |
|   38 | #358  | direct | post-handoff | A deleted Workspace's card leaves Home where the Owner can see it go                                        |
|   39 | #362  | direct | post-handoff | Recover leads with unsaved work and keeps the Idea's colour, and a running conversation offers Open Session |
|   40 | #363  | ticket | post-handoff | A change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine                         |
|   41 | #366  | ticket | post-handoff | Finishing an Idea closes its sheet and lands its chip in the opened Done fold                               |
|   42 | #390  | grill  | post-handoff | Update now from Settings on the phone                                                                       |
|   43 | #186  | ticket | post-handoff | Keyboard shortcuts on a wide screen                                                                         |
|   44 | #190  | ticket | post-handoff | The Session page holds still                                                                                |
|   45 | #255  | direct | post-handoff | Add a decision from one button and a short dialog, so the Idea sheet isn't carrying an open form            |
|   46 | #256  | direct | post-handoff | Open an Idea's Issue on GitHub in one tap from its sheet                                                    |
|   47 | #257  | ticket | post-handoff | The Idea sheet has one primary action, and opening a Session by hand folds away                             |
|   48 | #264  | ticket | post-handoff | Put Stages and Routes in order by dragging them in their lists, or by picking a place                       |
|   49 | #293  | direct | post-handoff | Every built Intent has its Storyboard and its walk, and a check holds them                                  |
|   50 | #280  | spec   | post-handoff | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades                |
|   51 | #351  | ticket | post-handoff | Check and Answer's screens take their shadows and shades, step by step                                      |
|   52 | #361  | direct | post-handoff | From a wide screen, the Idea queue spans the board and its Add field shows a title whole                    |
|   53 | #364  | direct | post-handoff | The board's GitHub line and Home's Workspace card say when a change wasn't applied                          |
|   54 | #365  | direct | post-handoff | Back from a Move's Session, the chip glides from the Stop it left to its new one                            |
|   55 | #427  | direct | post-handoff | An Exited or Stopped Session's page has Carry on as its one default Button                                  |
|   56 | #468  | ticket | post-handoff | An Idea sheet's content slides when it shows a child or Recover in its place                                |
|   57 | #173  | spec   | post-handoff | Every place has an address, and Back undoes a step                                                          |
|   58 | #509  | bug    | post-handoff | A Design language section's address lands short of it in WebKit                                             |
|   59 | #510  | bug    | post-handoff | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                                |
|   60 | #512  | flake  | post-handoff | A failed Workspace override's Callout wasn't found once on GitHub CI                                        |
|   61 | #519  | bug    | post-handoff | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                              |
|   62 | #520  | flake  | post-handoff | The motion recorder can miss a short fade in WebKit                                                         |
|   63 | #521  | bug    | post-handoff | In WebKit, a refresh from the Host can fade a Home card in again                                            |
|   64 | #80   | grill  | post-handoff | Should an Idea sit on parallel tracks?                                                                      |
|   65 | #353  | grill  | post-handoff | Be told outside the app when a Session needs you (Web Push)                                                 |
|   66 | #356  | ticket | post-handoff | Configure's places take their elevation and shades as their Storyboards design them                         |
|   67 | #360  | direct | post-handoff | A Stage's editor leads with its Prompt, and a Route's target is a Combobox                                  |
|   68 | #367  | direct | post-handoff | An Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action               |
|   69 | #178  | ticket | post-handoff | A Waiting Session opens at its question in one tap                                                          |
|   70 | #169  | spec   | post-handoff | Spec: today's UI follows the UX philosophy and design language                                              |
|   71 | #1    | prd    | post-handoff | PRD: k-factory, the software factory interface                                                              |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   72 | #10   | grill | parked | Per-Workspace Stages and prompts |
