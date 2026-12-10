/**
 * A Device's end of a terminal socket: xterm.js shows what tmux sends, and keystrokes and
 * size changes go back. It reconnects after a dropped connection while the Session runs.
 */

import { FitAddon } from "@xterm/addon-fit";
import { UnicodeGraphemesAddon } from "@xterm/addon-unicode-graphemes";
import { Terminal } from "@xterm/xterm";
import {
  TERMINAL_PATH,
  TERMINAL_SESSION_ENDED,
  type TerminalClientMessage,
} from "../../src/shared/api.ts";
import { type MirroredField, mirrorTypedLine } from "./mirroredField";
import { touchScrolls } from "./touchScroll";
import { wheelReports } from "./wheelReports";
import { onTerminalInput } from "./xtermInput.ts";

/**
 * A colour token from the theme in `index.css`, as written there. xterm.js can't read a CSS
 * variable, but it takes any colour a canvas does, oklch included.
 */
function themeColour(token: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

/**
 * Shift+Enter, with no other modifier, starts a new line in Claude Code's input: it calls
 * `newLine` instead of letting xterm.js send Enter. The key is caught on its way to the
 * terminal's hidden field, so it works whoever holds xterm.js's single custom key handler
 * (Smart typing takes it), and cancelled, so the field never sees it as a line break either.
 */
function shiftEnterStartsNewLine(element: HTMLElement, newLine: () => void): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    // Like xterm.js, skip keyCode 229 too: WebKit can deliver the Enter that commits an IME
    // composition after compositionend, with isComposing false.
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    event.stopPropagation();
    event.preventDefault();
    newLine();
  };
  element.addEventListener("keydown", onKeyDown, true);
  return () => element.removeEventListener("keydown", onKeyDown, true);
}

export interface TerminalConnection {
  /** Sends a key that isn't text, as if typed; it ends the line Smart typing mirrors. */
  type(data: string): void;
  /** Pastes `text` as xterm.js does, bracketed when Claude Code asked; it ends the typed line. */
  paste(text: string): void;
  /** Turns Smart typing (ADR 0008) on or off: the hidden field keeps the typed line or not. */
  smartTyping(on: boolean): void;
  fit(): void;
  focus(): void;
  dispose(): void;
}

const FALLBACK_FONT = "ui-monospace, Menlo, monospace";
const FONT = `"JetBrains Mono", ${FALLBACK_FONT}`;
const FONT_SIZE = 13;
const FONT_PROBE = `${FONT_SIZE}px "JetBrains Mono"`;

export function connectTerminal(
  element: HTMLElement,
  sessionId: string,
  onEnded: () => void,
): TerminalConnection {
  // Until its font has loaded the terminal uses a fallback: xterm.js measures its cells when
  // it opens, and cells measured with the fallback would leave too many rows for the font.
  const fontLoaded = document.fonts.check(FONT_PROBE);
  const terminal = new Terminal({
    fontFamily: fontLoaded ? FONT : FALLBACK_FONT,
    fontSize: FONT_SIZE,
    cursorBlink: true,
    scrollback: 0, // tmux owns the history (ADR-0001).
    theme: {
      background: themeColour("--background"),
      foreground: themeColour("--foreground"),
    },
    allowProposedApi: true, // the grapheme addon registers a Unicode version
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  // Measures emoji, skin tones, flags and joined emoji the way tmux does, so the cursor and
  // the text after one land where tmux puts them (#50). Marked experimental; k-bench uses it
  // for the same reason (ADR 0021).
  terminal.loadAddon(new UnicodeGraphemesAddon());
  terminal.open(element);
  fit.fit();
  // tmux holds the scrollback, so touch and wheel both scroll it with wheel reports.
  const reports = wheelReports(terminal);
  const stopTouchScroll = touchScrolls(element, reports);
  let typedLine: MirroredField | undefined;
  // Sent as typed, a line feed: Claude Code's new line, where Enter sends a carriage return.
  const stopShiftEnter = shiftEnterStartsNewLine(element, () => typeKey("\n"));

  let socket: WebSocket | undefined;
  let disposed = false;
  let retry: number | undefined;

  const send = (message: TerminalClientMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  const connect = () => {
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    const url = `${scheme}://${window.location.host}${TERMINAL_PATH}${sessionId}?cols=${terminal.cols}&rows=${terminal.rows}`;
    socket = new WebSocket(url);
    socket.onmessage = (event) => terminal.write(event.data as string);
    socket.onclose = (event) => {
      if (disposed) return;
      if (event.code === TERMINAL_SESSION_ENDED) {
        onEnded();
        return;
      }
      retry = window.setTimeout(connect, 1000);
    };
  };
  // Connect once the font is in and the size is final: tmux starts at the size the socket
  // asks for, and a resize sent while the socket is still connecting is lost.
  if (fontLoaded) connect();
  else
    void document.fonts
      .load(FONT_PROBE)
      // A font that fails to load still connects, at the fallback's size (ADR 0021).
      .catch(() => undefined)
      .then(() => {
        if (disposed) return;
        terminal.options.fontFamily = FONT;
        fit.fit();
        connect();
      });

  function typeKey(data: string) {
    terminal.input(data, true);
    typedLine?.clear();
  }

  onTerminalInput(terminal, (data, automatic) =>
    send(automatic ? { type: "input", data, automatic } : { type: "input", data }),
  );
  terminal.onResize(({ cols, rows }) => send({ type: "resize", cols, rows }));

  return {
    type: typeKey,
    paste(text) {
      terminal.paste(text);
      typedLine?.clear();
    },
    smartTyping(on) {
      typedLine?.dispose();
      typedLine = on ? mirrorTypedLine(terminal) : undefined;
    },
    fit: () => fit.fit(),
    focus: () => terminal.focus(),
    dispose() {
      disposed = true;
      window.clearTimeout(retry);
      typedLine?.dispose();
      stopShiftEnter();
      stopTouchScroll();
      reports.dispose();
      socket?.close();
      terminal.dispose();
    },
  };
}
