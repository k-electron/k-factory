import { useEffect, useRef, useState } from "react";
import { motionToken } from "../motion";

/**
 * How far past a moment the page waits for it to be over: a reset it redraws at, or a fade it
 * unmounts after. A behaviour timing, not a motion token (design language 1.6).
 */
export const SETTLE_MS = 50;

/**
 * Keeps what showed last while it fades out at `close`, so a page notice leaves smoothly
 * rather than vanishing (design language 1.6, 3.2). `value` is what to show, or null for
 * nothing; the answer is what to draw, and whether it is on its way out.
 */
export function usePresence<T>(value: T | null): { shown: T | null; leaving: boolean } {
  const [kept, setKept] = useState(value);
  const leaving = value === null && kept !== null;
  useEffect(() => {
    if (value !== null) setKept(value);
  }, [value]);
  useEffect(() => {
    if (!leaving) return;
    // Gone once its fade at `close` has run.
    const timer = setTimeout(
      () => setKept(null),
      motionToken("close").duration + SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [leaving]);
  return { shown: value ?? kept, leaving };
}

/**
 * A state that shows only once it has held `after` ms, then stays at least `atLeast` ms, and goes
 * only once it has been off for `offFor` ms (ticket 190): a blip never flashes a badge, one that
 * shows can be read, and an off that flips straight back on (a socket that opens and drops at
 * once) doesn't make it blink. Behaviour timings, not motion tokens (design language 1.6).
 */
export function useSteadyFlag(
  on: boolean,
  { after, atLeast, offFor }: { after: number; atLeast: number; offFor: number },
): boolean {
  const [shown, setShown] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (on === shown) return;
    const wait = on ? after : Math.max(offFor, atLeast - (Date.now() - since.current));
    const timer = setTimeout(() => {
      if (on) since.current = Date.now();
      setShown(on);
    }, wait);
    return () => clearTimeout(timer);
  }, [on, shown, after, atLeast, offFor]);
  return shown;
}
