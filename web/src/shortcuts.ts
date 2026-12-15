/**
 * Ticket 186 (design language 3.6, principle 23): the keys a fine pointer's keyboard has for the
 * frequent jobs, each beside its visible control. A letter alone, so no chord is needed; with
 * Ctrl, Cmd or Alt held, the key is the browser's or the system's.
 */
import type { NeedsYouRow } from "./attention.ts";

export type Shortcut = "up" | "next" | "view" | "capture";

/** Each job's key, as `aria-keyshortcuts` and Settings name it. */
export const SHORTCUT_KEYS: Record<Shortcut, string> = {
  up: "U",
  next: "N",
  view: "V",
  capture: "C",
};

/** What Settings lists: each key and what it does, then Enter on a chip, which was already so. */
export const SHORTCUTS: readonly { keys: string; does: string }[] = [
  { keys: SHORTCUT_KEYS.up, does: "Up, as the arrow at the top" },
  { keys: SHORTCUT_KEYS.next, does: "Open the next Session that needs you" },
  { keys: SHORTCUT_KEYS.view, does: "Switch a Session between Reading and Terminal" },
  { keys: SHORTCUT_KEYS.capture, does: "Add an Idea, from Home or a Session" },
  { keys: "Enter", does: "Open a focused chip's sheet; Space picks it up to move it" },
];

const BY_KEY = new Map(
  (Object.entries(SHORTCUT_KEYS) as [Shortcut, string][]).map(([job, key]) => [
    key.toLowerCase(),
    job,
  ]),
);

/** The job a key press asks for, if any: a letter alone, pressed once, not mid-composition. */
export function shortcutOf(event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}): Shortcut | undefined {
  if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
  if (event.repeat || event.isComposing) return undefined;
  return BY_KEY.get(event.key.toLowerCase());
}

/**
 * The row N opens: Home's first, or, from a Session in the list, the one after it, going round
 * to the first. Nothing when nothing else needs the Owner.
 */
export function nextNeedingYou(
  rows: readonly NeedsYouRow[],
  current?: string,
): NeedsYouRow | undefined {
  const at = rows.findIndex((row) => row.session.id === current);
  if (at < 0) return rows[0];
  const next = rows[(at + 1) % rows.length];
  return next && next.session.id !== current ? next : undefined;
}
