# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): the Owner asked on 15 Dec to harden the phone runs on a best guess of a touch phone, without a real iPhone: the WebKit bugs and the flakes seen once, each fixed at its cause in the app where it has one, else by having its test wait on the right state. Then the iPhone run blocks a merge again (#565). After it come three phone gaps found in k-bench's issue history, where the Owner hit them on an iPhone: a home screen icon (#682), links in the terminal (#680) and Copy in the Reading view (#681).
- **Next** (`phase:next`): the first install on the Mac mini, which is the Owner's own step (#2), and the PRD it all comes from (#1).
- **Later** (`phase:later`): work that needs a macOS Host to check.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-15.

## Now: harden the phone runs

| Rank | Issue | Type   | Phase | Title                                                                                                     |
| ---: | ----- | ------ | ----- | --------------------------------------------------------------------------------------------------------- |
|    1 | #519  | bug    | now   | In WebKit, what the Owner reads in the Reading view moves 2 px as a turn lands                            |
|    2 | #521  | bug    | now   | In WebKit, a refresh from the Host can fade a Home card in again                                          |
|    3 | #520  | flake  | now   | The motion recorder can miss a short fade in WebKit                                                       |
|    4 | #553  | flake  | now   | Flaky in WebKit, three times: a tap on the board just after the Idea sheet closes opens nothing           |
|    5 | #683  | flake  | now   | Flaky in WebKit again: the Idea sheet's top edge drops about 475 px for a frame after it has come to rest |
|    6 | #552  | flake  | now   | Flaky in WebKit, once: the capture's typed Idea was gone when Enter was pressed after picking a Workspace |
|    7 | #536  | flake  | now   | Flaky in WebKit: Compose's Send test ran out its time once on the iPhone                                  |
|    8 | #560  | flake  | now   | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view                |
|    9 | #640  | flake  | now   | Flaky in WebKit, once: a child's sheet content had no sheet-pane on the new side of its slide             |
|   10 | #559  | flake  | now   | Flaky on the Pixel, once: a click on Done in a long Stage list picked nothing                             |
|   11 | #590  | flake  | now   | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session            |
|   12 | #662  | flake  | now   | Flaky on desktop, once: a Move beside the Reading view left two dialogs open                              |
|   13 | #678  | flake  | now   | Flaky on CI, once: the terminal docs screenshot found an animation still running after its at-rest wait   |
|   14 | #646  | flake  | now   | Flaky on CI, once: a fresh Session's attached screen stayed empty in the /size test                       |
|   15 | #620  | flake  | now   | Flaky check: the long-frame stall test saw no hold after ten pulses                                       |
|   16 | #512  | flake  | now   | A failed Workspace override's Callout wasn't found once on GitHub CI                                      |
|   17 | #685  | bug    | now   | Settings' k-factory tab cuts Show the design language at the bottom of an iPhone's first screen           |
|   18 | #686  | flake  | now   | A Design section's heading link once landed 31 px short in WebKit                                         |
|   19 | #565  | chore  | now   | Make the iPhone (WebKit) run blocking again once its flakes are fixed                                     |
|   20 | #682  | ticket | now   | A home screen icon for k-factory on iPhone                                                                |
|   21 | #680  | ticket | now   | A tap on a web address in a Session's terminal opens it in a new tab                                      |
|   22 | #681  | ticket | now   | Copy a reply, a message or a code block from the Reading view in one tap                                  |

## Next: the first install, and the PRD

| Rank | Issue | Type  | Phase | Title                                          |
| ---: | ----- | ----- | ----- | ---------------------------------------------- |
|   23 | #2    | chore | next  | Check the first install on the Mac mini        |
|   24 | #1    | prd   | next  | PRD: k-factory, the software factory interface |

## Later: macOS Hosts

| Rank | Issue | Type   | Phase | Title                                                                              |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------- |
|   25 | #623  | ticket | later | The browser tests pass on a macOS Host, so check:all passes from a Workspace there |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   26 | #10   | grill | parked | Per-Workspace Stages and prompts |
