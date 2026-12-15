# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): what most makes k-factory a better AI-DLC orchestrator: the Idea, grill, spec, tickets, build, review and retro flow, and the Sessions it runs in. #2 is the Owner's own step, so builders pass over it.
- **Next** (`phase:next`): elevation, motion, Storyboards and layout.
- **Later** (`phase:later`): bugs and flakes that don't block a merge, and the iPhone run made blocking again once they are fixed.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-14.

## Now: the AI-DLC flow and Sessions

| Rank | Issue | Type   | Phase | Title                                                                                                            |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------------------------------------- |
|    1 | #2    | chore  | now   | Check the first install on the Mac mini                                                                          |
|    2 | #527  | ticket | now   | A Workspace's Sessions run the project's own setup, tests and dev servers, k-factory's beside the installed Host |
|    3 | #623  | ticket | now   | The browser tests pass on a macOS Host, so check:all passes from a Workspace there                               |
|    4 | #80   | grill  | now   | Should an Idea sit on parallel tracks?                                                                           |

## Next: polish across the screens

| Rank | Issue | Type   | Phase | Title                                                                                        |
| ---: | ----- | ------ | ----- | -------------------------------------------------------------------------------------------- |
|    5 | #280  | spec   | next  | Spec: every Intent has a Storyboard before its screens, and the page gets shadows and shades |
|    6 | #356  | ticket | next  | Configure's places take their elevation and shades as their Storyboards design them          |
|    7 | #624  | bug    | next  | In dark, danger words and grey words under a wash fall below 4.5:1 on a raised face          |
|    8 | #169  | spec   | next  | Spec: today's UI follows the UX philosophy and design language                               |
|    9 | #1    | prd    | next  | PRD: k-factory, the software factory interface                                               |

## Later: WebKit bugs and flakes

| Rank | Issue | Type  | Phase | Title                                                                                                          |
| ---: | ----- | ----- | ----- | -------------------------------------------------------------------------------------------------------------- |
|   10 | #632  | bug   | later | On an iPhone's shorter first screen, Add decision falls below it, and Storyboard 14's gap note no longer holds |
|   11 | #639  | bug   | later | In WebKit, Go to latest stands 7 px over the note above the field, not 12 px clear of it                       |
|   12 | #640  | flake | later | Flaky in WebKit, once: a child's sheet content had no sheet-pane on the new side of its slide                  |
|   13 | #602  | flake | later | An e2e shard is cancelled when Ubuntu's apt mirror is slow while installing the browsers' libraries            |
|   14 | #608  | flake | later | The macOS Host job on main is sometimes cancelled after 15 minutes without a runner                            |
|   15 | #590  | flake | later | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session                 |
|   16 | #512  | flake | later | A failed Workspace override's Callout wasn't found once on GitHub CI                                           |
|   17 | #509  | bug   | later | A Design language section's address lands short of it in WebKit                                                |
|   18 | #510  | bug   | later | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                                   |
|   19 | #519  | bug   | later | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                                 |
|   20 | #521  | bug   | later | In WebKit, a refresh from the Host can fade a Home card in again                                               |
|   21 | #520  | flake | later | The motion recorder can miss a short fade in WebKit                                                            |
|   22 | #536  | flake | later | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                       |
|   23 | #552  | flake | later | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace      |
|   24 | #553  | flake | later | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing                |
|   25 | #559  | flake | later | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                                  |
|   26 | #560  | flake | later | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                     |
|   27 | #565  | chore | later | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                          |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   28 | #10   | grill | parked | Per-Workspace Stages and prompts |
