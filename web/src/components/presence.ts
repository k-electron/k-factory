import { useEffect, useState } from "react";

/**
 * How far past a moment the page waits for it to be over: a reset it redraws at, or a fade it
 * unmounts after. A behaviour timing, not a motion token (design language 1.6).
 */
export const SETTLE_MS = 50;

/** The `close` motion token's length, as the page has it: shorter under reduced motion. */
export function closeDuration(): number {
  const style = getComputedStyle(document.documentElement);
  return Number.parseFloat(style.getPropertyValue("--motion-close-duration")) || 0;
}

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
    const timer = setTimeout(() => setKept(null), closeDuration() + SETTLE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  return { shown: value ?? kept, leaving };
}
