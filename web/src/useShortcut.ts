import { useEffect, useRef } from "react";
import { useIsTouch } from "./hooks.ts";
import { SHORTCUT_KEYS, type Shortcut, shortcutOf } from "./shortcuts.ts";

/** Where a key is typed, not taken: a field, anything editable, or the terminal. */
const TYPING =
  "input, textarea, select, [contenteditable]:not([contenteditable=false]), .xterm";

/** A layer over the page, which Escape leaves: a key must never act on the page behind it. */
const LAYER = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/**
 * Answers `shortcut`'s key with `run` (ticket 186), on a fine pointer only, and never while the
 * Owner types in a field or the terminal or while a dialog, sheet or menu is open. Without `run`
 * the key does nothing here. Gives the key for the control's `aria-keyshortcuts`, while it works.
 */
export function useShortcut(
  shortcut: Shortcut,
  run: (() => void) | undefined,
): string | undefined {
  const coarse = useIsTouch();
  const latest = useRef(run);
  latest.current = run;
  const on = !coarse && run !== undefined;
  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || shortcutOf(event) !== shortcut) return;
      if (event.target instanceof Element && event.target.closest(TYPING)) return;
      if (document.querySelector(LAYER)) return;
      event.preventDefault();
      latest.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, shortcut]);
  return on ? SHORTCUT_KEYS[shortcut] : undefined;
}
