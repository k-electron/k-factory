import { type DependencyList, useEffect, useState } from "react";

/** Whether the page matches a media query, following it as the window changes. */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** Whether the page is phone-sized: one column, Sheets from the bottom. */
export function useIsPhone(): boolean {
  return useMediaQuery("(max-width: 767px)");
}

/**
 * Whether the Device is touched (a coarse pointer): a phone or a tablet, whatever its width.
 * What the Owner taps by finger, such as the terminal's key rows, follows this (ticket 175).
 */
export function useIsTouch(): boolean {
  return useMediaQuery("(pointer: coarse)");
}

/**
 * Whether the page is wide enough for the Pipeline beside the terminal (#59): a tablet in
 * landscape or a desktop. Narrower, the terminal is a page of its own.
 */
export function useIsWide(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}

/** How long something may take before its Spinner or Skeleton shows (design language 3.3). */
const SPINNER_AFTER_MS = 1000;

/**
 * Whether a wait has gone on long enough to show that it is waiting: true once `waiting` has
 * held for a second, false as soon as it stops, so a quick load shows nothing (design language
 * 3.3).
 */
export function useSpinnerDue(waiting: boolean): boolean {
  const [due, setDue] = useState(false);
  useEffect(() => {
    setDue(false);
    if (!waiting) return;
    const timer = setTimeout(() => setDue(true), SPINNER_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  return due;
}

/**
 * Reads `load()` whenever `deps` change, and hands its answer to `land` or its failure to `fail`,
 * unless `deps` have changed or the component has gone since: a late answer never overwrites a
 * newer one.
 */
export function useRead<T>(
  load: () => Promise<T>,
  land: (answer: T) => void,
  fail: (caught: unknown) => void,
  deps: DependencyList,
): void {
  useEffect(
    () => {
      let current = true;
      load().then(
        (answer) => current && land(answer),
        (caught: unknown) => current && fail(caught),
      );
      return () => {
        current = false;
      };
    },
    // biome-ignore lint/correctness/useExhaustiveDependencies: the caller's deps say when to read
    deps,
  );
}
