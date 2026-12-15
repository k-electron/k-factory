# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): the Owner asked on 15 Dec to harden the phone runs on a best guess of a touch phone, without a real iPhone: the WebKit bugs and the flakes seen once, each fixed at its cause in the app where it has one, else by having its test wait on the right state. Then the iPhone run blocks a merge again (#565).
- **Next** (`phase:next`): the first install on the Mac mini, which is the Owner's own step (#2), and the PRD it all comes from (#1).
- **Later** (`phase:later`): work that needs a macOS Host to check.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-15.

## Now: harden the phone runs

| Rank | Issue | Type  | Phase | Title                                                                                                     |
| ---: | ----- | ----- | ----- | --------------------------------------------------------------------------------------------------------- |
|    1 | #509  | bug   | now   | A Design language section's address lands short of it in WebKit                                           |
|    2 | #510  | bug   | now   | The plan meter's ticks read under 3:1 in WebKit on an iPhone                                              |
|    3 | #519  | bug   | now   | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                            |
|    4 | #521  | bug   | now   | In WebKit, a refresh from the Host can fade a Home card in again                                          |
|    5 | #520  | flake | now   | The motion recorder can miss a short fade in WebKit                                                       |
|    6 | #553  | flake | now   | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|    7 | #552  | flake | now   | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|    8 | #536  | flake | now   | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|    9 | #560  | flake | now   | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|   10 | #640  | flake | now   | Flaky in WebKit, once: a child's sheet content had no sheet-pane on the new side of its slide             |
|   11 | #559  | flake | now   | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   12 | #590  | flake | now   | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session            |
|   13 | #662  | flake | now   | Flaky on desktop, once: a Move beside the Reading view left two dialogs open                              |
|   14 | #678  | flake | now   | Flaky on CI, once: the terminal docs screenshot found an animation still running after its at-rest wait   |
|   15 | #646  | flake | now   | Flaky on CI, once: a fresh Session's attached screen stayed empty in the /size test                       |
|   16 | #620  | flake | now   | Flaky check: the long-frame stall test saw no hold after ten pulses                                       |
|   17 | #512  | flake | now   | A failed Workspace override's Callout wasn't found once on GitHub CI                                      |
|   18 | #565  | chore | now   | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |

## Next: the first install, and the PRD

| Rank | Issue | Type  | Phase | Title                                          |
| ---: | ----- | ----- | ----- | ---------------------------------------------- |
|   19 | #2    | chore | next  | Check the first install on the Mac mini        |
|   20 | #1    | prd   | next  | PRD: k-factory, the software factory interface |

## Later: macOS Hosts

| Rank | Issue | Type   | Phase | Title                                                                              |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------- |
|   21 | #623  | ticket | later | The browser tests pass on a macOS Host, so check:all passes from a Workspace there |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   22 | #10   | grill | parked | Per-Workspace Stages and prompts |
