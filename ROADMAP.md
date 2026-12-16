# Roadmap

One ordered line of every open issue, tagged by type. Work runs down it in order; within an item, work runs in parallel and is pipelined (the next item's grill or tickets can start while the current one is in CI).

- **Now** (`phase:now`): first, the Owner's simplification pass of 16 Dec (aimed at cutting back whatever was over-engineered): dead code, leftovers from the macOS runner, upgrade paths no install needs yet, and the biggest modules split by concept, each change guarded by the existing tests (#742 to #754). Then: the Owner asked on 15 Dec to harden the phone runs on a best guess of a touch phone, without a real iPhone: the WebKit bugs and the flakes seen once, each fixed at its cause in the app where it has one, else by having its test wait on the right state. The iPhone run blocks a merge again (#565), and the phone gaps found in k-bench's issue history, where the Owner hit them on an iPhone, are built: a home screen icon (#682), links in the terminal (#680), Copy in the Reading view (#681) and a key that closes the keyboard (#731). The first blocking runs turned up three more WebKit flakes (#733, #734, #735).
- **Next** (`phase:next`): the first install on the Mac mini, which is the Owner's own step (#2), and the PRD it all comes from (#1).
- **Later** (`phase:later`): work that needs a macOS Host to check.
- **Parked** (`parked`): out of the active order; waits on the Owner.

Each issue carries one `type:` label and one `phase:` label. `docs/roadmap/order.txt` holds the same order, one line per issue; change both together. To reorder, move lines; an item never comes before an issue it is blocked by.

Updated 2026-12-16.

## Now: simplify, then harden the phone runs

| Rank | Issue | Type   | Phase | Title                                                                                            |
| ---: | ----- | ------ | ----- | ------------------------------------------------------------------------------------------------ |
|    1 | #742  | ticket | now   | Sweep dead code, and exports that only their own file uses                                       |
|    2 | #743  | ticket | now   | Remove the CI leftovers from the macOS runner                                                    |
|    3 | #744  | ticket | now   | Drop the upgrade paths and shims for states that no install has                                  |
|    4 | #745  | ticket | now   | Split store.ts by concept: migrations in their own module, Issue diffs with the sync             |
|    5 | #746  | ticket | now   | Sessions: one Workspace-folder guard, one Launch-options helper, one refusal error               |
|    6 | #747  | ticket | now   | Tmux and transcripts: drop test-only surface and the one-caller pager                            |
|    7 | #748  | ticket | now   | GitHub reads: one conditional-request cache instead of two                                       |
|    8 | #749  | ticket | now   | Idea sheet: draw Move to once, and let each section own its rise                                 |
|    9 | #750  | ticket | now   | Split the Idea sheet into files by concept                                                       |
|   10 | #751  | ticket | now   | Web: one copy each of the glide switch, the read-in-effect guard and the view-transition wrapper |
|   11 | #752  | ticket | now   | e2e: share opening an Idea's sheet and seeding a Workspace with an Idea                          |
|   12 | #753  | ticket | now   | Keep the roadmap order in one file                                                               |
|   13 | #754  | ticket | now   | Cut the blast-radius test plan to the rules that pay                                             |
|   14 | #560  | flake  | now   | Flaky in WebKit, once: back at the end of the Reading view, a new reply landed out of view       |
|   15 | #590  | flake  | now   | Flaky on desktop, once: picking Grill in Move to left the second Idea's sheet open, no Session   |
|   16 | #620  | flake  | now   | Flaky check: the long-frame stall test saw no hold after ten pulses                              |
|   17 | #512  | flake  | now   | A failed Workspace override's Callout wasn't found once on GitHub CI                             |
|   18 | #733  | flake  | now   | Flaky in WebKit, once more: capture Add Idea on Enter shows no status (after #552)               |

## Next: the first install, and the PRD

| Rank | Issue | Type  | Phase | Title                                                                  |
| ---: | ----- | ----- | ----- | ---------------------------------------------------------------------- |
|   19 | #2    | chore | next  | Check the first install on the Mac mini                                |
|   20 | #1    | prd   | next  | PRD: k-factory, the software factory interface                         |
|   21 | #649  | map   | next  | Map: k-factory as a great AI-DLC orchestrator for the Owner's projects |

## Later: macOS Hosts

| Rank | Issue | Type   | Phase | Title                                                                              |
| ---: | ----- | ------ | ----- | ---------------------------------------------------------------------------------- |
|   22 | #623  | ticket | later | The browser tests pass on a macOS Host, so check:all passes from a Workspace there |
|   23 | #739  | ticket | later | Playwright 1.66's WebKit fails the Design page phone specs, so it stays at 1.65.2  |

## Parked

| Rank | Issue | Type  | Phase  | Title                            |
| ---: | ----- | ----- | ------ | -------------------------------- |
|   24 | #10   | grill | parked | Per-Workspace Stages and prompts |
