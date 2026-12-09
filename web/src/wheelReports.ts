import type { Terminal } from "@xterm/xterm";
import { wheelStep } from "./scrollMath";

/**
 * How many lines tmux used to scroll scrollback per wheel report, and how many reports a
 * desktop wheel step now sends, so desktop scrolling feels as it always has.
 */
const REPORTS_PER_WHEEL_STEP = 5;

export interface WheelReports {
  /**
   * Sends one wheel report per line: positive scrolls down towards the live screen,
   * negative up into scrollback, as a wheel's `deltaY` does.
   */
  scroll(lines: number): void;
  /** The height in CSS pixels of one line, which is what one report scrolls scrollback by. */
  lineHeight(): number;
  dispose(): void;
}

/**
 * Turns line counts into mouse-wheel reports to the Session. tmux scrolls scrollback one line
 * per report (`SERVER_OPTIONS` in `src/server/tmux.ts` binds it so); this is the only
 * place in the web app that relies on that. A full-screen program that reads the wheel
 * itself picks its own step per report.
 *
 * Each line goes through xterm.js as a synthetic one-line wheel event, so xterm.js keeps
 * owning the mouse encoding. xterm.js sends at most one report per wheel event, so a real
 * wheel step (mouse or trackpad) is taken over here and sent as several.
 */
export function wheelReports(terminal: Terminal): WheelReports {
  let sending = false;
  let partialLines = 0;

  const lineHeight = () => {
    const screen = terminal.element?.querySelector<HTMLElement>(".xterm-screen");
    const height = (screen?.clientHeight ?? 0) / terminal.rows;
    return height > 0 ? height : 1;
  };

  const scroll = (lines: number) => {
    const element = terminal.element;
    if (!element || lines === 0) return;
    const rect = element.getBoundingClientRect();
    const init: WheelEventInit = {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      deltaY: Math.sign(lines),
      deltaMode: WheelEvent.DOM_DELTA_LINE,
    };
    sending = true;
    try {
      for (let i = 0; i < Math.abs(lines); i++) {
        element.dispatchEvent(new WheelEvent("wheel", init));
      }
    } finally {
      sending = false;
    }
  };

  const stepOf = (event: WheelEvent): number => {
    const { fastScrollSensitivity = 5, scrollSensitivity = 1 } = terminal.options;
    const modifier = event.altKey || event.ctrlKey ? fastScrollSensitivity : 1;
    const next = wheelStep(
      event,
      lineHeight(),
      partialLines,
      modifier * scrollSensitivity,
    );
    partialLines = next.carry;
    return next.step;
  };

  terminal.attachCustomWheelEventHandler((event) => {
    if (sending || event.shiftKey || event.deltaY === 0) return true;
    scroll(stepOf(event) * REPORTS_PER_WHEEL_STEP);
    event.preventDefault();
    return false;
  });

  return {
    scroll,
    lineHeight,
    dispose: () => terminal.attachCustomWheelEventHandler(() => true),
  };
}
