/**
 * One turn of the long-frame checks' spinning task (issue 481): it reads `clock` until `end`
 * and says whether two reads in a row were over 100 ms apart, as they are when the runner holds
 * the page off the CPU. It runs in the page too, so it uses nothing outside itself.
 */
export function turnSawHold(clock: () => number, end: number): boolean {
  // One read both looks for the gap and ends the turn: a hold that lands just before a read of
  // the end alone would otherwise end the turn unseen, about one hold in two (issue 620).
  let last = clock();
  for (;;) {
    const now = clock();
    if (now - last > 100) return true;
    if (now >= end) return false;
    last = now;
  }
}
