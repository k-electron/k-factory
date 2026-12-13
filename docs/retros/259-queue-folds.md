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
checks that line instead.

## Reviews

I did both review axes myself, one after the other: Standards (biome, the theme and comment rules,
the device-storage rule in design language 3.9) and Spec (each acceptance criterion of #259,
#517 and #518 against the phone e2e).
