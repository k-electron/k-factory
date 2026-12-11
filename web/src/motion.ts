import type { MotionToken } from "./designLanguage.ts";

/**
 * A CSS time in milliseconds. The build writes the motion tokens in seconds (`200ms` becomes
 * `.2s`), so the unit has to be read, not assumed (tickets 188 and 224).
 */
export function cssTimeInMs(time: string): number {
  const value = Number.parseFloat(time);
  if (Number.isNaN(value)) return 0;
  return time.trim().endsWith("ms") ? value : value * 1000;
}

/**
 * A motion token's duration in milliseconds and its easing, as the page has them now
 * (index.css, design language 1.6): shorter under reduced motion.
 */
export function motionToken(name: MotionToken): { duration: number; easing: string } {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: cssTimeInMs(style.getPropertyValue(`--motion-${name}-duration`)),
    easing: style.getPropertyValue(`--motion-${name}-easing`).trim() || "ease-out",
  };
}

/** The Owner's device asks for reduced motion: what moves fades in place (rule 8). */
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
