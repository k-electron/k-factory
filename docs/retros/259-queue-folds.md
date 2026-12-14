# Retro: on a phone the Idea queue is one well that folds to its newest five (#259, #517, #518)

## What changed

On a one-column board (a phone, or the panel beside a terminal) the Idea queue is now one
full-width well: its pill and count on top, the queue's drag line, its chips at full width and the
add form under them, in the thumb's reach (ticket 517). Past five Ideas it shows the last five
and folds the older ones above them; a ghost `Show all N` opens them in place and `Show fewer`
folds them, and the Device remembers which for each Workspace (ticket 518). With twenty queued
Ideas the Flow tabs stay on the first screen of a Pixel 7. A new Idea fades in just above the
form as the oldest shown one fades into the fold, so the form doesn't move. A wide board keeps
its row until #361. The fold's key is forgotten with its Workspace, like the empty Flows' fold,
and both now share one per-Workspace fold (`web/src/workspaceFold.ts`).

**Calls:** the fold keeps the queue's order and shows its end, the newest, as the issue asks; the
older ones open above, not below, so the form stays under the thumb either way. The whole well
takes a dropped chip, folded or not. Since main gained the queue's one drag line (#176) while
this branch waited, the line sits on top of the well, under the pill, once for the queue.

**What went well:** the Red (`e2e/queue-fold-phone.spec.ts`) measured the first screen with
twenty Ideas, so the fold was judged by what the Owner sees, not by a count of chips.

**What went badly:** the branch waited a day behind other work, and its first push was refused by
the theme test: two comments wrote issue numbers with a hash, which the hex-colour check reads as
a colour. Comments in `web/src` now say "ticket N". After the merge with main, the Host notice
test found the chip it expected under the notice no longer there, as the drag line now is; it
checks that line instead. The demo showed the queue's pill cut to `Idea que… 12` at its fixed
112 px; in the well it now grows to its whole name (Red, then Green).

**Did the UX drift?** No step was added to Storyboard 10 or 1; Add moved under the chips as
designed. **Did the docs drift?** The guide, Storyboards 1, 7 and 10, the design language and the
board screenshots change here. The branch and its worktree are cleared with the merge.

**Order:** #259, #517 and #518 leave the order, and #254 is first.

## Reviews

I did both review axes myself, one after the other: Standards (biome, the theme and comment rules,
the device-storage rule in design language 3.9) and Spec (each acceptance criterion of #259,
#517 and #518 against the phone e2e).

## What the gate found

The iPhone shard failed one test, deterministically: "a chip dropped on a folded queue lands in
it" drags the chip with a finger through Chrome's DevTools protocol, which WebKit doesn't speak.
It is tagged `chromiumOnly(THROUGH_CDP)` like every other CDP drag spec; the drop path is the
same code in both engines, and the WebKit fold tests (Show all, Show fewer, Add) still run.
