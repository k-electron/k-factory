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
|    2 | #353  | grill  | now   | Be told outside the app when a Session needs you (Web Push)                                                      |
|    3 | #190  | ticket | now   | The Session page holds still                                                                                     |
|    4 | #257  | ticket | now   | The Idea sheet has one primary action, and opening a Session by hand folds away                                  |
|    5 | #367  | direct | now   | An Idea at a Stage with no Session yet offers Start Session as its sheet's one primary action                    |
|    6 | #366  | ticket | now   | Finishing an Idea closes its sheet and lands its chip in the opened Done fold                                    |
|    7 | #255  | direct | now   | Add a decision from one button and a short dialog, so the Idea sheet isn't carrying an open form                 |
|    8 | #256  | direct | now   | Open an Idea's Issue on GitHub in one tap from its sheet                                                         |
|    9 | #362  | direct | now   | Recover leads with unsaved work and keeps the Idea's colour, and a running conversation offers Open Session      |
|   10 | #363  | ticket | now   | A change that wasn't applied leads the Idea's sheet, with Keep GitHub's or Use mine                              |
|   11 | #364  | direct | now   | The board's GitHub line and Home's Workspace card say when a change wasn't applied                               |
|   12 | #527  | ticket | now   | A Workspace's Sessions run the project's own setup, tests and dev servers, k-factory's beside the installed Host |
|   13 | #264  | ticket | now   | Put Stages and Routes in order by dragging them in their lists, or by picking a place                            |
|   14 | #360  | direct | now   | A Stage's editor leads with its Prompt, and a Route's target is a Combobox                                       |
|   15 | #80   | grill  | now   | Should an Idea sit on parallel tracks?                                                                           |
|   16 | #186  | ticket | now   | Keyboard shortcuts on a wide screen                                                                              |
|   17 | #261  | direct | now   | New Workspace's Create button names the folder it will use                                                       |
|   18 | #390  | grill  | now   | Update now from Settings on the phone                                                                            |

## Next: polish across the screens

| Rank | Issue | Type   | Phase | Title                                                                                        |
| ---: | ----- | ------ | ----- | -------------------------------------------------------------------------------------------- |
|   19 | #358  | direct | next  | A deleted Workspace's card leaves Home where the Owner can see it go                         |
|   20 | #361  | direct | next  | From a wide screen, the Idea queue spans the board and its Add field shows a title whole     |
|   21 | #365  | direct | next  | Back from a Move's Session, the chip glides from the Stop it left to its new one             |
|   22 | #293  | direct | next  | Every built Intent has its Storyboard and its walk, and a check holds them                   |
|   23 | #280  | spec   | next  | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades |
|   24 | #351  | ticket | next  | Check and Answer's screens take their shadows and shades, step by step                       |
|   25 | #356  | ticket | next  | Configure's places take their elevation and shades as their Storyboards design them          |
|   26 | #169  | spec   | next  | Spec: today's UI follows the UX philosophy and design language                               |
|   27 | #1    | prd    | next  | PRD: k-factory, the software factory interface                                               |

## Later: WebKit bugs and flakes

| Rank | Issue | Type  | Phase | Title                                                                                                     |
| ---: | ----- | ----- | ----- | --------------------------------------------------------------------------------------------------------- |
|   28 | #590  | flake | later | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session            |
|   29 | #512  | flake | later | A failed Workspace override's Callout wasn't found once on GitHub CI                                      |
|   30 | #509  | bug   | later | A Design language section's address lands short of it in WebKit                                           |
|   31 | #510  | bug   | later | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                              |
|   32 | #519  | bug   | later | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                            |
|   33 | #521  | bug   | later | In WebKit, a refresh from the Host can fade a Home card in again                                          |
|   34 | #520  | flake | later | The motion recorder can miss a short fade in WebKit                                                       |
|   35 | #536  | flake | later | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|   36 | #552  | flake | later | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|   37 | #553  | flake | later | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|   38 | #559  | flake | later | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   39 | #560  | flake | later | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   40 | #565  | chore | later | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   41 | #10   | grill | parked | Per-Workspace Stages and prompts |
