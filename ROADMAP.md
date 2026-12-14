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
|    1 | #2    | chore  | pre-handoff | Check the first install on the Mac mini                                                                   |
|    2 | #527  | ticket | pre-handoff | k-factory's dev environment and scripts run from a k-factory Workspace on the Host                        |
|    3 | #529  | direct | pre-handoff | CI and merging run from the Owner's own GitHub sign-in on the Mac                                         |
|    4 | #581  | chore  | pre-handoff | Move the build boxes to the repo's roadmap scripts and retire the shared-folder copy                      |
|    5 | #532  | ticket | pre-handoff | The roadmap dashboard runs from the repo on the Owner's Mac                                               |
|    6 | #493  | flake  | pre-handoff | The plan-reset meters test races its own 2-second window on a busy runner                                 |
|    7 | #536  | flake  | pre-handoff | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|    8 | #552  | flake  | pre-handoff | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|    9 | #559  | flake  | pre-handoff | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   10 | #560  | flake  | pre-handoff | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   11 | #553  | flake  | pre-handoff | Flaky in WebKit: a chip tapped just after the Idea sheet closes takes focus but opens nothing             |
|   12 | #565  | chore  | pre-handoff | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |
|   13 | #392  | grill  | pre-handoff | Keys typed after an iPhone sleeps aren't lost                                                             |
|   14 | #533  | direct | pre-handoff | Handoff checklist: walk the handoff with the Owner on the Mac                                             |
|   15 | #526  | map    | goal        | Handoff: the Owner develops k-factory with k-factory, from a Workspace on the Mac                         |

## After the handoff

| Rank | Issue | Type   | Phase        | Title                                                                                                       |
| ---: | ----- | ------ | ------------ | ----------------------------------------------------------------------------------------------------------- |
|   16 | #72   | direct | post-handoff | Drag the panel's width beside the terminal, kept per Device                                                 |
|   17 | #175  | ticket | post-handoff | Controls sized for the thumb, by pointer                                                                    |
|   18 | #184  | ticket | post-handoff | UI words follow the glossary and voice                                                                      |
|   19 | #191  | direct | post-handoff | Sheets and dialogs stay whole                                                                               |
|   20 | #192  | direct | post-handoff | Settings lists, folds and the theme move smoothly                                                           |
|   21 | #249  | direct | post-handoff | Pages cross over with their content rising into place                                                       |
|   22 | #238  | spec   | post-handoff | Spec: k-factory gets its pizzaz: decoration that sits inside Primer, light and dark                         |
|   23 | #260  | direct | post-handoff | Home's one loud control is opening a Workspace, and New Workspace is a quiet Add in the TopBar              |
|   24 | #261  | direct | post-handoff | New Workspace's Create button names the folder it will use                                                  |
|   25 | #354  | ticket | post-handoff | A Session shows whether Claude Code is working or has handed the turn back                                  |
|   26 | #358  | direct | post-handoff | A deleted Workspace's card leaves Home where the Owner can see it go                                        |
|   27 | #362  | direct | post-handoff | Recover leads with unsaved work and keeps the Idea's colour, and a running conversation offers Open Session |
|   28 | #363  | ticket | post-handoff | A change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine                         |
|   29 | #366  | ticket | post-handoff | Finishing an Idea closes its sheet and lands its chip in the opened Done fold                               |
|   30 | #390  | grill  | post-handoff | Update now from Settings on the phone                                                                       |
|   31 | #186  | ticket | post-handoff | Keyboard shortcuts on a wide screen                                                                         |
|   32 | #190  | ticket | post-handoff | The Session page holds still                                                                                |
|   33 | #255  | direct | post-handoff | Add a decision from one button and a short dialog, so the Idea sheet isn't carrying an open form            |
|   34 | #256  | direct | post-handoff | Open an Idea's Issue on GitHub in one tap from its sheet                                                    |
|   35 | #257  | ticket | post-handoff | The Idea sheet has one primary action, and opening a Session by hand folds away                             |
|   36 | #264  | ticket | post-handoff | Put Stages and Routes in order by dragging them in their lists, or by picking a place                       |
|   37 | #293  | direct | post-handoff | Every built Intent has its Storyboard and its walk, and a check holds them                                  |
|   38 | #280  | spec   | post-handoff | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades                |
|   39 | #351  | ticket | post-handoff | Check and Answer's screens take their shadows and shades, step by step                                      |
|   40 | #361  | direct | post-handoff | From a wide screen, the Idea queue spans the board and its Add field shows a title whole                    |
|   41 | #364  | direct | post-handoff | The board's GitHub line and Home's Workspace card say when a change wasn't applied                          |
|   42 | #365  | direct | post-handoff | Back from a Move's Session, the chip glides from the Stop it left to its new one                            |
|   43 | #427  | direct | post-handoff | An Exited or Stopped Session's page has Carry on as its one default Button                                  |
|   44 | #468  | ticket | post-handoff | An Idea sheet's content slides when it shows a child or Recover in its place                                |
|   45 | #173  | spec   | post-handoff | Every place has an address, and Back undoes a step                                                          |
|   46 | #509  | bug    | post-handoff | A Design language section's address lands short of it in WebKit                                             |
|   47 | #510  | bug    | post-handoff | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                                |
|   48 | #512  | flake  | post-handoff | A failed Workspace override's Callout wasn't found once on GitHub CI                                        |
|   49 | #519  | bug    | post-handoff | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                              |
|   50 | #520  | flake  | post-handoff | The motion recorder can miss a short fade in WebKit                                                         |
|   51 | #521  | bug    | post-handoff | In WebKit, a refresh from the Host can fade a Home card in again                                            |
|   52 | #80   | grill  | post-handoff | Should an Idea sit on parallel tracks?                                                                      |
|   53 | #353  | grill  | post-handoff | Be told outside the app when a Session needs you (Web Push)                                                 |
|   54 | #356  | ticket | post-handoff | Configure's places take their elevation and shades as their Storyboards design them                         |
|   55 | #360  | direct | post-handoff | A Stage's editor leads with its Prompt, and a Route's target is a Combobox                                  |
|   56 | #367  | direct | post-handoff | An Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action               |
|   57 | #178  | ticket | post-handoff | A Waiting Session opens at its question in one tap                                                          |
|   58 | #169  | spec   | post-handoff | Spec: today's UI follows the UX philosophy and design language                                              |
|   59 | #1    | prd    | post-handoff | PRD: k-factory, the software factory interface                                                              |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   60 | #10   | grill | parked | Per-Workspace Stages and prompts |
