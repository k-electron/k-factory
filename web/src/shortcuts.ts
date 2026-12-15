/** Ticket 186: the keys a fine pointer's keyboard has for the frequent jobs. */
import type { NeedsYouRow } from "./attention.ts";

export type Shortcut = "up" | "next" | "view" | "capture";

export const SHORTCUTS: readonly { keys: string; does: string }[] = [];

export function shortcutOf(_event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}): Shortcut | undefined {
  return undefined;
}

export function nextNeedingYou(
  _rows: readonly NeedsYouRow[],
  _current?: string,
): NeedsYouRow | undefined {
  return undefined;
}
