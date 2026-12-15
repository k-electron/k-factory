# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): what most makes k-factory a better AI-DLC orchestrator: the Idea, grill, spec, tickets, build, review and retro flow, and the Sessions it runs in. #2 is the Owner's own step, so builders pass over it. Its items #654 to #659 come from the map [k-factory as a great AI-DLC orchestrator for the Owner's projects](https://github.com/k-electron/k-factory/issues/649), which holds the decisions behind them.
- **Next** (`phase:next`): elevation, motion, Storyboards and layout.
- **Later** (`phase:later`): work that needs a macOS Host to check, bugs and flakes that don't block a merge, and the iPhone run made blocking again once they are fixed.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-15.

## Now: the AI-DLC flow and Sessions

| Rank | Issue | Type   | Phase | Title                                                                                                 |
| ---: | ----- | ------ | ----- | ----------------------------------------------------------------------------------------------------- |
|    1 | #2    | chore  | now   | Check the first install on the Mac mini                                                               |
|    2 | #658  | ticket | now   | A Move onto a Continue Stage compacts the conversation first when it is past the Owner's context line |
|    3 | #654  | grill  | now   | How does the Owner see an Idea's running app from the phone?                                          |

## Next: polish across the screens

| Rank | Issue | Type   | Phase | Title                                                                                        |
| ---: | ----- | ------ | ----- | -------------------------------------------------------------------------------------------- |
|    4 | #659  | ticket | next  | One Ticket can be built on its own, in a fresh Session                                       |
|    5 | #280  | spec   | next  | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades |
|    6 | #1    | prd    | next  | PRD: k-factory, the software factory interface                                               |

## Later: macOS Hosts, WebKit bugs and flakes

| Rank | Issue | Type   | Phase | Title                                                                                                     |
| ---: | ----- | ------ | ----- | --------------------------------------------------------------------------------------------------------- |
|    7 | #623  | ticket | later | The browser tests pass on a macOS Host, so check:all passes from a Workspace there                        |
|    8 | #639  | bug    | later | In WebKit, Go to latest stands 7 px over the note above the field, not 12 px clear of it                  |
|    9 | #640  | flake  | later | Flaky in WebKit, once: a child's sheet content had no sheet-pane on the new side of its slide             |
|   10 | #646  | flake  | later | Flaky on CI, once: a fresh Session's attached screen stayed empty in the /size test                       |
|   11 | #662  | flake  | later | Flaky on desktop, once: a Move beside the Reading view left two dialogs open                              |
|   12 | #664  | flake  | later | Flaky on CI, once: the idea-sheet docs screenshot in dark differed by 2,658 pixels                        |
|   13 | #620  | flake  | later | Flaky check: the long-frame stall test saw no hold after ten pulses                                       |
|   14 | #590  | flake  | later | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session            |
|   15 | #512  | flake  | later | A failed Workspace override's Callout wasn't found once on GitHub CI                                      |
|   16 | #509  | bug    | later | A Design language section's address lands short of it in WebKit                                           |
|   17 | #510  | bug    | later | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                              |
|   18 | #519  | bug    | later | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                            |
|   19 | #521  | bug    | later | In WebKit, a refresh from the Host can fade a Home card in again                                          |
|   20 | #520  | flake  | later | The motion recorder can miss a short fade in WebKit                                                       |
|   21 | #536  | flake  | later | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|   22 | #552  | flake  | later | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|   23 | #553  | flake  | later | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|   24 | #559  | flake  | later | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   25 | #560  | flake  | later | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   26 | #565  | chore  | later | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   27 | #10   | grill | parked | Per-Workspace Stages and prompts |
