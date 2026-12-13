/** What a menu does with the tap that closes it. */

/**
 * Keeps the click that ends a tap from landing on what lay under an open menu. A menu closes as
 * the finger goes down, which lets the page take pointers again before the click arrives, so on
 * a phone the tap that closed it would also press what lay under it (the TopBar's arrow, Send,
 * a chip on the board). The next press forgets it, so a touch that scrolled rather than tapped
 * swallows nothing later.
 */
export function swallowNextClick() {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    forget();
  };
  const forget = () => {
    document.removeEventListener("click", swallow, true);
    document.removeEventListener("pointerdown", forget, true);
  };
  document.addEventListener("click", swallow, true);
  // After this press has been handled, so only the next one forgets.
  setTimeout(() => document.addEventListener("pointerdown", forget, true));
}
