# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): what most makes k-factory a better AI-DLC orchestrator: the Idea, grill, spec, tickets, build, review and retro flow, and the Sessions it runs in. #2 is the Owner's own step, so builders pass over it. Its items #654 to #659 come from the map [k-factory as a great AI-DLC orchestrator for the Owner's projects](https://github.com/k-electron/k-factory/issues/649), which holds the decisions behind them.
- **Next** (`phase:next`): elevation, motion, Storyboards and layout.
- **Later** (`phase:later`): bugs and flakes that don't block a merge, and the iPhone run made blocking again once they are fixed.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-15.

## Now: the AI-DLC flow and Sessions

| Rank | Issue | Type   | Phase | Title                                                                                                            |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------------------------------------- |
|    1 | #2    | chore  | now   | Check the first install on the Mac mini                                                                          |
|    2 | #655  | ticket | now   | Each Idea works in its own worktree and branch, so Ideas in one Workspace run side by side                       |
|    3 | #656  | ticket | now   | A Session the plan's limit stopped carries on by itself once the limit resets                                    |
|    4 | #657  | ticket | now   | The Idea's pull request shows its checks: passing, failing or running                                            |
|    5 | #658  | ticket | now   | A Move onto a Continue Stage compacts the conversation first when it is past the Owner's context line            |
|    6 | #654  | grill  | now   | How does the Owner see an Idea's running app from the phone?                                                     |
|    7 | #527  | ticket | now   | A Workspace's Sessions run the project's own setup, tests and dev servers, k-factory's beside the installed Host |
|    8 | #623  | ticket | now   | The browser tests pass on a macOS Host, so check:all passes from a Workspace there                               |
|    9 | #80   | grill  | now   | Should an Idea sit on parallel tracks?                                                                           |

## Next: polish across the screens

| Rank | Issue | Type   | Phase | Title                                                                                        |
| ---: | ----- | ------ | ----- | -------------------------------------------------------------------------------------------- |
|   10 | #659  | ticket | next  | One Ticket can be built on its own, in a fresh Session                                       |
|   11 | #280  | spec   | next  | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades |
|   12 | #169  | spec   | next  | Spec: today's UI follows the UX philosophy and design language                               |
|   13 | #1    | prd    | next  | PRD: k-factory, the software factory interface                                               |

## Later: WebKit bugs and flakes

| Rank | Issue | Type  | Phase | Title                                                                                                          |
| ---: | ----- | ----- | ----- | -------------------------------------------------------------------------------------------------------------- |
|   14 | #632  | bug   | later | On an iPhone's shorter first screen, Add decision falls below it, and Storyboard 14's gap note no longer holds |
|   15 | #639  | bug   | later | In WebKit, Go to latest stands 7 px over the note above the field, not 12 px clear of it                       |
|   16 | #640  | flake | later | Flaky in WebKit, once: a child's sheet content had no sheet-pane on the new side of its slide                  |
|   17 | #646  | flake | later | Flaky on CI, once: a fresh Session's attached screen stayed empty in the /size test                            |
|   18 | #620  | flake | later | Flaky check: the long-frame stall test saw no hold after ten pulses                                            |
|   19 | #590  | flake | later | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session                 |
|   20 | #512  | flake | later | A failed Workspace override's Callout wasn't found once on GitHub CI                                           |
|   21 | #509  | bug   | later | A Design language section's address lands short of it in WebKit                                                |
|   22 | #510  | bug   | later | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                                   |
|   23 | #519  | bug   | later | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                                 |
|   24 | #521  | bug   | later | In WebKit, a refresh from the Host can fade a Home card in again                                               |
|   25 | #520  | flake | later | The motion recorder can miss a short fade in WebKit                                                            |
|   26 | #536  | flake | later | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                       |
|   27 | #552  | flake | later | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace      |
|   28 | #553  | flake | later | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing                |
|   29 | #559  | flake | later | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                                  |
|   30 | #560  | flake | later | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                     |
|   31 | #565  | chore | later | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                          |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   32 | #10   | grill | parked | Per-Workspace Stages and prompts |
