# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Before the handoff** ends at the handoff goal, #526: the Owner develops k-factory with k-factory, from a Workspace on the Mac. In-flight pull requests come first, so nothing is left half built.
- **After the handoff** is the Owner's roadmap, labelled `phase:post-handoff`.
- **Parked** items wait on the Owner and are out of the active order.

Each issue carries one `type:` label and a `phase:` label. The roadmap dashboard reads the same order from `docs/roadmap/order.txt`; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated Dec 14, 2026.

## Before the handoff

| Rank | Issue | Type   | Phase       | Title                                                                                                     |
| ---: | ----- | ------ | ----------- | --------------------------------------------------------------------------------------------------------- |
|    1 | #359  | ticket | pre-handoff | Settings opens in two tabs, Pipeline and k-factory, so Appearance and the Update are in the first screen  |
|    2 | #553  | flake  | pre-handoff | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|    3 | #262  | ticket | pre-handoff | A Session's page names its Idea in full on a phone, with the view switch in thumb reach and in words      |
|    4 | #263  | ticket | pre-handoff | Close a running Session, open its Idea or Recover from the Session page, on a phone too                   |
|    5 | #373  | direct | pre-handoff | A control's edge reads at 3:1 on every shade, light and dark                                              |
|    6 | #2    | chore  | pre-handoff | Check the first install on the Mac mini                                                                   |
|    7 | #389  | grill  | pre-handoff | Install, update, rollback and uninstall run on a macOS CI runner                                          |
|    8 | #527  | ticket | pre-handoff | k-factory's dev environment and scripts run from a k-factory Workspace on the Host                        |
|    9 | #528  | ticket | pre-handoff | The Stage prompts reach Matt Pocock's skills from the plugin in k-factory's own Workspace                 |
|   10 | #529  | direct | pre-handoff | CI and merging run from the Owner's own GitHub sign-in on the Mac                                         |
|   11 | #530  | direct | pre-handoff | The Owner can run the roadmap: AGENTS.md, a builders guide and the triage labels in the repo              |
|   12 | #531  | ticket | pre-handoff | Any other project becomes a Workspace with the same flow, and nothing k-factory-specific                  |
|   13 | #532  | ticket | pre-handoff | The roadmap dashboard runs from the repo on the Owner's Mac                                               |
|   14 | #493  | flake  | pre-handoff | The plan-reset meters test races its own 2-second window on a busy runner                                 |
|   15 | #546  | flake  | pre-handoff | Flaky check: the lost-conversation notice test lost its tmux pane once                                    |
|   16 | #536  | flake  | pre-handoff | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|   17 | #552  | flake  | pre-handoff | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|   18 | #559  | flake  | pre-handoff | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   19 | #560  | flake  | pre-handoff | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   20 | #392  | grill  | pre-handoff | Keys typed after an iPhone sleeps aren't lost                                                             |
|   21 | #533  | direct | pre-handoff | Handoff checklist: walk the handoff with the Owner on the Mac                                             |
|   22 | #526  | map    | goal        | Handoff: the Owner develops k-factory with k-factory, from a Workspace on the Mac                         |

## After the handoff

| Rank | Issue | Type   | Phase        | Title                                                                                                       |
| ---: | ----- | ------ | ------------ | ----------------------------------------------------------------------------------------------------------- |
|   23 | #72   | direct | post-handoff | Drag the panel's width beside the terminal, kept per Device                                                 |
|   24 | #175  | ticket | post-handoff | Controls sized for the thumb, by pointer                                                                    |
|   25 | #184  | ticket | post-handoff | UI words follow the glossary and voice                                                                      |
|   26 | #191  | direct | post-handoff | Sheets and dialogs stay whole                                                                               |
|   27 | #192  | direct | post-handoff | Settings lists, folds and the theme move smoothly                                                           |
|   28 | #249  | direct | post-handoff | Pages cross over with their content rising into place                                                       |
|   29 | #238  | spec   | post-handoff | Spec: k-factory gets its pizzaz: decoration that sits inside Primer, light and dark                         |
|   30 | #260  | direct | post-handoff | Home's one loud control is opening a Workspace, and New Workspace is a quiet Add in the TopBar              |
|   31 | #261  | direct | post-handoff | New Workspace's Create button names the folder it will use                                                  |
|   32 | #354  | ticket | post-handoff | A Session shows whether Claude Code is working or has handed the turn back                                  |
|   33 | #358  | direct | post-handoff | A deleted Workspace's card leaves Home where the Owner can see it go                                        |
|   34 | #362  | direct | post-handoff | Recover leads with unsaved work and keeps the Idea's colour, and a running conversation offers Open Session |
|   35 | #363  | ticket | post-handoff | A change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine                         |
|   36 | #366  | ticket | post-handoff | Finishing an Idea closes its sheet and lands its chip in the opened Done fold                               |
|   37 | #390  | grill  | post-handoff | Update now from Settings on the phone                                                                       |
|   38 | #186  | ticket | post-handoff | Keyboard shortcuts on a wide screen                                                                         |
|   39 | #190  | ticket | post-handoff | The Session page holds still                                                                                |
|   40 | #255  | direct | post-handoff | Add a decision from one button and a short dialog, so the Idea sheet isn't carrying an open form            |
|   41 | #256  | direct | post-handoff | Open an Idea's Issue on GitHub in one tap from its sheet                                                    |
|   42 | #257  | ticket | post-handoff | The Idea sheet has one primary action, and opening a Session by hand folds away                             |
|   43 | #264  | ticket | post-handoff | Put Stages and Routes in order by dragging them in their lists, or by picking a place                       |
|   44 | #293  | direct | post-handoff | Every built Intent has its Storyboard and its walk, and a check holds them                                  |
|   45 | #280  | spec   | post-handoff | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades                |
|   46 | #351  | ticket | post-handoff | Check and Answer's screens take their shadows and shades, step by step                                      |
|   47 | #361  | direct | post-handoff | From a wide screen, the Idea queue spans the board and its Add field shows a title whole                    |
|   48 | #364  | direct | post-handoff | The board's GitHub line and Home's Workspace card say when a change wasn't applied                          |
|   49 | #365  | direct | post-handoff | Back from a Move's Session, the chip glides from the Stop it left to its new one                            |
|   50 | #427  | direct | post-handoff | An Exited or Stopped Session's page has Carry on as its one default Button                                  |
|   51 | #468  | ticket | post-handoff | An Idea sheet's content slides when it shows a child or Recover in its place                                |
|   52 | #173  | spec   | post-handoff | Every place has an address, and Back undoes a step                                                          |
|   53 | #509  | bug    | post-handoff | A Design language section's address lands short of it in WebKit                                             |
|   54 | #510  | bug    | post-handoff | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                                |
|   55 | #512  | flake  | post-handoff | A failed Workspace override's Callout wasn't found once on GitHub CI                                        |
|   56 | #519  | bug    | post-handoff | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                              |
|   57 | #520  | flake  | post-handoff | The motion recorder can miss a short fade in WebKit                                                         |
|   58 | #521  | bug    | post-handoff | In WebKit, a refresh from the Host can fade a Home card in again                                            |
|   59 | #80   | grill  | post-handoff | Should an Idea sit on parallel tracks?                                                                      |
|   60 | #353  | grill  | post-handoff | Be told outside the app when a Session needs you (Web Push)                                                 |
|   61 | #356  | ticket | post-handoff | Configure's places take their elevation and shades as their Storyboards design them                         |
|   62 | #360  | direct | post-handoff | A Stage's editor leads with its Prompt, and a Route's target is a Combobox                                  |
|   63 | #367  | direct | post-handoff | An Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action               |
|   64 | #178  | ticket | post-handoff | A Waiting Session opens at its question in one tap                                                          |
|   65 | #169  | spec   | post-handoff | Spec: today's UI follows the UX philosophy and design language                                              |
|   66 | #1    | prd    | post-handoff | PRD: k-factory, the software factory interface                                                              |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   67 | #10   | grill | parked | Per-Workspace Stages and prompts |
