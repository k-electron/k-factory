# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): what most makes k-factory a better AI-DLC orchestrator: the Idea, grill, spec, tickets, build, review and retro flow, and the Sessions it runs in. #2 is the Owner's own step, so builders pass over it.
- **Next** (`phase:next`): elevation, motion, Storyboards and layout.
- **Later** (`phase:later`): bugs and flakes that don't block a merge, and the iPhone run made blocking again once they are fixed.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated Dec 14, 2026.

## Now: the AI-DLC flow and Sessions

| Rank | Issue | Type   | Phase | Title                                                                                                            |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------------------------------------- |
|    1 | #2    | chore  | now   | Check the first install on the Mac mini                                                                          |
|    2 | #354  | ticket | now   | A Session shows whether Claude Code is working or has handed the turn back                                       |
|    3 | #468  | ticket | now   | An Idea sheet's content slides when it shows a child or Recover in its place                                     |
|    4 | #173  | spec   | now   | Every place has an address, and Back undoes a step                                                               |
|    5 | #178  | ticket | now   | A Waiting Session opens at its question in one tap                                                               |
|    6 | #353  | grill  | now   | Be told outside the app when a Session needs you (Web Push)                                                      |
|    7 | #427  | direct | now   | An Exited or Stopped Session's page has Carry on as its one default Button                                       |
|    8 | #190  | ticket | now   | The Session page holds still                                                                                     |
|    9 | #257  | ticket | now   | The Idea sheet has one primary action, and opening a Session by hand folds away                                  |
|   10 | #367  | direct | now   | An Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action                    |
|   11 | #366  | ticket | now   | Finishing an Idea closes its sheet and lands its chip in the opened Done fold                                    |
|   12 | #255  | direct | now   | Add a decision from one button and a short dialog, so the Idea sheet isn't carrying an open form                 |
|   13 | #256  | direct | now   | Open an Idea's Issue on GitHub in one tap from its sheet                                                         |
|   14 | #362  | direct | now   | Recover leads with unsaved work and keeps the Idea's colour, and a running conversation offers Open Session      |
|   15 | #363  | ticket | now   | A change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine                              |
|   16 | #364  | direct | now   | The board's GitHub line and Home's Workspace card say when a change wasn't applied                               |
|   17 | #527  | ticket | now   | A Workspace's Sessions run the project's own setup, tests and dev servers, k-factory's beside the installed Host |
|   18 | #264  | ticket | now   | Put Stages and Routes in order by dragging them in their lists, or by picking a place                            |
|   19 | #360  | direct | now   | A Stage's editor leads with its Prompt, and a Route's target is a Combobox                                       |
|   20 | #80   | grill  | now   | Should an Idea sit on parallel tracks?                                                                           |
|   21 | #186  | ticket | now   | Keyboard shortcuts on a wide screen                                                                              |
|   22 | #261  | direct | now   | New Workspace's Create button names the folder it will use                                                       |
|   23 | #390  | grill  | now   | Update now from Settings on the phone                                                                            |

## Next: polish across the screens

| Rank | Issue | Type   | Phase | Title                                                                                        |
| ---: | ----- | ------ | ----- | -------------------------------------------------------------------------------------------- |
|   24 | #358  | direct | next  | A deleted Workspace's card leaves Home where the Owner can see it go                         |
|   25 | #361  | direct | next  | From a wide screen, the Idea queue spans the board and its Add field shows a title whole     |
|   26 | #365  | direct | next  | Back from a Move's Session, the chip glides from the Stop it left to its new one             |
|   27 | #293  | direct | next  | Every built Intent has its Storyboard and its walk, and a check holds them                   |
|   28 | #280  | spec   | next  | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades |
|   29 | #351  | ticket | next  | Check and Answer's screens take their shadows and shades, step by step                       |
|   30 | #356  | ticket | next  | Configure's places take their elevation and shades as their Storyboards design them          |
|   31 | #169  | spec   | next  | Spec: today's UI follows the UX philosophy and design language                               |
|   32 | #1    | prd    | next  | PRD: k-factory, the software factory interface                                               |

## Later: WebKit bugs and flakes

| Rank | Issue | Type  | Phase | Title                                                                                                     |
| ---: | ----- | ----- | ----- | --------------------------------------------------------------------------------------------------------- |
|   33 | #590  | flake | later | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session            |
|   34 | #512  | flake | later | A failed Workspace override's Callout wasn't found once on GitHub CI                                      |
|   35 | #509  | bug   | later | A Design language section's address lands short of it in WebKit                                           |
|   36 | #510  | bug   | later | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                              |
|   37 | #519  | bug   | later | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                            |
|   38 | #521  | bug   | later | In WebKit, a refresh from the Host can fade a Home card in again                                          |
|   39 | #520  | flake | later | The motion recorder can miss a short fade in WebKit                                                       |
|   40 | #536  | flake | later | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|   41 | #552  | flake | later | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|   42 | #553  | flake | later | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|   43 | #559  | flake | later | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   44 | #560  | flake | later | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   45 | #565  | chore | later | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   46 | #10   | grill | parked | Per-Workspace Stages and prompts |
