import { useEffect, useState } from "react";

/** How much the visible height must drop (width unchanged) to count as the keyboard. */
const KEYBOARD_MIN_DROP = 100;

/** The part of the page the Owner can see above the phone's on-screen keyboard. */
export interface AboveKeyboard {
  top: number;
  height: number;
}

/** What the Owner can see of the page: the visual viewport where there is one. */
function visible() {
  const viewport = window.visualViewport;
  return {
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
    top: viewport?.offsetTop ?? 0,
  };
}

/**
 * Whether keyboard focus is where the Owner types into a Session: a terminal (xterm.js types
 * through a hidden textarea) or the Compose field under the Reading view (ticket 144).
 */
function typingIntoSession(): boolean {
  return document.activeElement?.closest(".xterm, [data-compose-field]") != null;
}

/**
 * While the phone's on-screen keyboard is up, the area visible above it; otherwise undefined.
 * The keyboard is up when a terminal or the Compose field is focused and the visible height
 * has dropped while the width stayed the same (a rotation changes the width, so it is not
 * mistaken for the keyboard). It is the same test on Android, which shrinks the page for the
 * keyboard, and on iPhone, where WebKit lays the keyboard over the page and only the visual
 * viewport shrinks; iOS also scrolls the page up to reveal the focused field, so `top` can be
 * above 0. A hardware keyboard opens nothing, so nothing drops.
 */
export function useKeyboardUp(enabled: boolean): AboveKeyboard | undefined {
  const [above, setAbove] = useState<AboveKeyboard>();

  useEffect(() => {
    if (!enabled) return;
    let baseline = visible();
    let wasUp = false;

    const update = () => {
      const now = visible();
      const focused = typingIntoSession();
      // The size the page has without a keyboard: followed while the Owner isn't typing into
      // the Session (so it is the size from just before the keyboard opens), and across
      // rotations.
      if (!focused) baseline = now;
      else if (now.width !== baseline.width) {
        // A rotation. The page's size without a keyboard is unknown now, so if the keyboard
        // was up it stays up (until typing loses focus or the page grows again).
        baseline = wasUp ? { ...now, height: now.height + KEYBOARD_MIN_DROP } : now;
      } else if (now.height > baseline.height)
        baseline = { ...baseline, height: now.height };
      wasUp = focused && baseline.height - now.height >= KEYBOARD_MIN_DROP;
      setAbove((previous) => {
        if (!wasUp) return undefined;
        if (previous?.top === now.top && previous.height === now.height) return previous;
        return { top: now.top, height: now.height };
      });
    };

    update();
    const viewport = window.visualViewport;
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      setAbove(undefined);
    };
  }, [enabled]);

  return above;
}
