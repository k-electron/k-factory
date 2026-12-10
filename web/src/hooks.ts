import { useEffect, useState } from "react";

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
 * Whether the page is wide enough for the Pipeline beside the terminal (#59): a tablet in
 * landscape or a desktop. Narrower, the terminal is a page of its own.
 */
export function useIsWide(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}
