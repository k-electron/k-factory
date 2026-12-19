import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { ELEVATION_LEVELS } from "../designLanguage";

/**
 * tailwind-merge, told that `text-code`, the title tiers and the Label are font sizes (index.css), not
 * colours, and that the elevation levels (design language 1.5) are shadows, so one replaces a
 * registry's own.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["code", "display", "title", "heading", "label"],
      shadow: [...ELEVATION_LEVELS],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
