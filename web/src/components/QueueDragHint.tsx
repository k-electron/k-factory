import { useSyncExternalStore } from "react";

const COARSE = "(pointer: coarse)";

function subscribe(changed: () => void) {
  const query = matchMedia(COARSE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/**
 * The Idea queue's one line that a chip can be dragged (ticket 176), since nothing on a chip
 * shows it (no drag handle, #96): on a touch screen it says to hold first, as the long press
 * picks a chip up. Muted, once for the queue, and only while it holds a chip.
 */
export function QueueDragHint() {
  const coarse = useSyncExternalStore(subscribe, () => matchMedia(COARSE).matches);
  return (
    <p className="px-1 text-muted-foreground text-xs">
      {coarse ? "Hold a chip, then drag it onto a Stop" : "Drag a chip onto a Stop"}
    </p>
  );
}
