import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** tailwind-merge, told that `text-code` is a font size (index.css), not a colour. */
const twMerge = extendTailwindMerge({ extend: { theme: { text: ["code"] } } });

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
