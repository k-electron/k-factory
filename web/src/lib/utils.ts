import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { ELEVATION_LEVELS } from "../designLanguage";

/**
 * tailwind-merge, told that `text-code` is a font size (index.css), not a colour, and that the
 * elevation levels (design language 1.5) are shadows, so one replaces a registry's own.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["code"],
      shadow: [...ELEVATION_LEVELS],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
