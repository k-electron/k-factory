# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): nothing open. The simplification pass of 16 Dec is done (#742 to #754, and #759), and so is the phone hardening the Owner asked for on 15 Dec: the iPhone run blocks a merge again (#565), the phone gaps from k-bench's history are built (#680, #681, #682, #731), and every flake seen once is fixed at its cause or has its test wait as a finger would (#560, #512, #590, #620, #733, #734, #735).
- **Next** (`phase:next`): the first install on the Mac mini, which is the Owner's own step (#2), and the PRD it all comes from (#1).
- **Later** (`phase:later`): work that needs a macOS Host to check.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-16.

## Next: the first install, and the PRD

| Rank | Issue | Type  | Phase | Title                                                                  |
| ---: | ----- | ----- | ----- | ---------------------------------------------------------------------- |
|    1 | #2    | chore | next  | Check the first install on the Mac mini                                |
|    2 | #1    | prd   | next  | PRD: k-factory, the software factory interface                         |
|    3 | #649  | map   | next  | Map: k-factory as a great AI-DLC orchestrator for the Owner's projects |

## Later: macOS Hosts

| Rank | Issue | Type   | Phase | Title                                                                              |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------- |
|    4 | #623  | ticket | later | The browser tests pass on a macOS Host, so check:all passes from a Workspace there |
|    5 | #739  | ticket | later | Playwright 1.66's WebKit fails the Design page phone specs, so it stays at 1.65.2  |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|    6 | #10   | grill | parked | Per-Workspace Stages and prompts |
