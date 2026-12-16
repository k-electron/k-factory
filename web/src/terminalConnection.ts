/**
 * A Device's end of a terminal socket: xterm.js shows what tmux sends, and keystrokes and
 * size changes go back. It reconnects after a dropped connection while the Session runs,
 * keeping what was typed meanwhile (`keepConnected.ts`, #51).
 */

import { FitAddon } from "@xterm/addon-fit";
import { UnicodeGraphemesAddon } from "@xterm/addon-unicode-graphemes";
import { type ITheme, Terminal } from "@xterm/xterm";
import { TERMINAL_PATH, type TerminalClientMessage } from "../../src/shared/api.ts";
import { COLOR_SCHEME_CHANGED } from "./appearance.ts";
import { type KeptConnection, keepConnected } from "./keepConnected.ts";
import {
  isLinkAddress,
  openLink,
  opensOnClick,
  plainTextLinks,
  tapOpensLink,
} from "./links.ts";
import { type MirroredField, mirrorTypedLine } from "./mirroredField";
import { touchScrolls } from "./touchScroll";
import { wheelReports } from "./wheelReports";
import { onTerminalInput } from "./xtermInput.ts";

/**
 * A colour token from the theme in `index.css`, as written there. xterm.js can't read a CSS
 * variable, but it takes any colour a canvas does.
 */
function themeColour(token: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

/** The 16 ANSI colours by xterm.js's name; each is held in `--terminal-` and its kebab-case. */
const ANSI = [
  "black",
  "red",
  "green",
  "yellow",
  "blue",
  "magenta",
  "cyan",
  "white",
  "brightBlack",
  "brightRed",
  "brightGreen",
  "brightYellow",
  "brightBlue",
  "brightMagenta",
  "brightCyan",
  "brightWhite",
] as const;

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Primer's terminal palette for the colour scheme shown now (ticket 125). */
function palette(): ITheme {
  return {
    background: themeColour("--background"),
    foreground: themeColour("--foreground"),
    cursor: themeColour("--terminal-cursor"),
    cursorAccent: themeColour("--terminal-cursor-accent"),
    selectionBackground: themeColour("--terminal-selection-background"),
    ...Object.fromEntries(
      ANSI.map((name) => [name, themeColour(`--terminal-${kebab(name)}`)]),
    ),
  };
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
  /** Lets go of focus, so a phone's on-screen keyboard goes down (ticket 731). */
  blur(): void;
  dispose(): void;
}

/**
 * What makes the Session take this terminal's size (#52, ADR 0023): sent only by a page the
 * Owner can see, since tmux can't tell a hidden tab from one in view.
 */
const CLAIM: TerminalClientMessage = { type: "claim" };
const RELEASE: TerminalClientMessage = { type: "release" };

const isVisible = () => document.visibilityState !== "hidden";

/**
 * Retries, or asks an open socket whether it is alive (ticket 392), when the page becomes
 * visible again, is shown again from the back-forward cache, or the browser comes back online
 * while the page is visible: a hidden page is a sleeping phone, where a socket only drops again
 * (k-bench fixed the same in its reconnect).
 */
function retryWhenAwake(retry: () => void): () => void {
  const retryIfVisible = () => {
    if (isVisible()) retry();
  };
  document.addEventListener("visibilitychange", retryIfVisible);
  window.addEventListener("online", retryIfVisible);
  window.addEventListener("pageshow", retryIfVisible);
  return () => {
    document.removeEventListener("visibilitychange", retryIfVisible);
    window.removeEventListener("online", retryIfVisible);
    window.removeEventListener("pageshow", retryIfVisible);
  };
}

/**
 * Who this terminal is to the server, the same for each of its sockets, so a key sent again on
 * a new socket isn't typed twice (ticket 392). Random; `crypto.randomUUID` needs a secure page,
 * which a Device on the tailnet's address is, and the Dev instance on a LAN address isn't.
 */
function clientId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * A soft reset (DECSTR), then the start of a synchronized update (DEC mode 2026): what goes
 * before tmux's redraw when a new socket replaces the screen an earlier one drew. xterm.js
 * keeps the old screen until tmux ends its redraw's own synchronized update (its `sync`
 * terminal feature, `src/server/tmux.ts`), then draws the new one whole, in one frame (#51,
 * from k-bench). Not a full reset (RIS), which empties the drawn screen at once.
 */
const RESET_AND_HOLD_FRAMES = "\x1b[!p\x1b[?2026h";

const FONT_SIZE = 13;

/**
 * The terminal's font, from `--font-mono` (design language 1.2), so it can't drift from the
 * Code style's: the stack as the token gives it, the same stack without its first family (the
 * web font) while that loads, and the probe that asks whether it has (ticket 476, ADR 0021).
 */
export function terminalFont(stack: string): {
  font: string;
  fallback: string;
  probe: string;
} {
  const families = stack
    .split(",")
    .map((family) => family.trim())
    .filter(Boolean);
  const [first = "monospace", ...rest] = families;
  return {
    font: families.join(", "),
    fallback: rest.join(", ") || "monospace",
    probe: `${FONT_SIZE}px ${first}`,
  };
}

export interface TerminalEvents {
  /** The Session ended: there is nothing left to show. */
  onEnded(): void;
  /** True while the socket is down and retries go on; false once one is open again. */
  onReconnecting(on: boolean): void;
  /** The Owner sent `data`: a key, a paste or a click, never the terminal's own answers. */
  onTyped?(data: string): void;
  /** The Session drew for the first time, so the terminal can fade in on it (ticket 190). */
  onDrawn?(): void;
}

export function connectTerminal(
  element: HTMLElement,
  sessionId: string,
  { onEnded, onReconnecting, onTyped, onDrawn }: TerminalEvents,
): TerminalConnection {
  // Until its font has loaded the terminal uses a fallback: xterm.js measures its cells when
  // it opens, and cells measured with the fallback would leave too many rows for the font.
  const { font, fallback, probe } = terminalFont(
    getComputedStyle(document.documentElement).getPropertyValue("--font-mono"),
  );
  const fontLoaded = document.fonts.check(probe);
  const terminal = new Terminal({
    fontFamily: fontLoaded ? font : fallback,
    fontSize: FONT_SIZE,
    cursorBlink: true,
    scrollback: 0, // tmux owns the history (ADR-0001).
    theme: palette(),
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
  // A tap on a web address opens it in a new tab, and a Cmd-click does on a desktop (ticket 680).
  const stopTouchScroll = touchScrolls(element, reports, tapOpensLink(terminal));
  const plainLinks = terminal.registerLinkProvider(plainTextLinks(terminal));
  terminal.options.linkHandler = {
    activate: (event, text) => {
      if (opensOnClick(event) && isLinkAddress(text)) openLink(text);
    },
  };
  let typedLine: MirroredField | undefined;
  // Sent as typed, a line feed: Claude Code's new line, where Enter sends a carriage return.
  const stopShiftEnter = shiftEnterStartsNewLine(element, () => typeKey("\n"));

  let connection: KeptConnection | undefined;
  let disposed = false;
  let drawn = false;

  const send = (message: TerminalClientMessage) => connection?.send(message);
  const client = clientId();

  // Connects once the font is in and the size is final: tmux starts at the size the socket
  // asks for. Each retry opens at the terminal's size then.
  const connect = () => {
    connection = keepConnected({
      open: () => {
        const scheme = window.location.protocol === "https:" ? "wss" : "ws";
        const socket = new WebSocket(
          `${scheme}://${window.location.host}${TERMINAL_PATH}${sessionId}?cols=${terminal.cols}&rows=${terminal.rows}&client=${client}`,
        );
        // The server's acknowledgements and pongs come as binary frames (ticket 392).
        socket.binaryType = "arraybuffer";
        // Each socket, reconnects included, claims the Session's size only if the Owner can
        // see the page as it opens. Ahead of what was typed meanwhile.
        socket.addEventListener("open", () => {
          if (isVisible()) socket.send(JSON.stringify(CLAIM));
        });
        return socket;
      },
      wake: retryWhenAwake,
      awake: isVisible,
      output: (data, replacesScreen) => {
        terminal.write(replacesScreen ? RESET_AND_HOLD_FRAMES + data : data);
        if (!drawn) {
          drawn = true;
          onDrawn?.();
        }
      },
      reconnecting: (on) => {
        onReconnecting(on);
        typedLine?.clear(); // the keyboard starts a fresh line as the socket drops, and as it returns
      },
      ended: onEnded,
    });
  };
  if (fontLoaded) connect();
  else
    void document.fonts
      .load(probe)
      // A font that fails to load still connects, at the fallback's size (ADR 0021).
      .catch(() => undefined)
      .then(() => {
        if (disposed) return;
        terminal.options.fontFamily = font;
        fit.fit();
        connect();
      });

  function typeKey(data: string) {
    terminal.input(data, true);
    typedLine?.clear();
  }

  onTerminalInput(terminal, (data, automatic) => {
    send(automatic ? { type: "input", data, automatic } : { type: "input", data });
    if (!automatic) onTyped?.(data);
  });
  terminal.onResize(({ cols, rows }) => send({ type: "resize", cols, rows }));
  // The page coming into view claims the Session's size, and going out of view lets go of it.
  // Only on an open socket: a claim kept for a socket still opening could go out once the page
  // is hidden again, and that socket claims as it opens anyway, if the page is visible then.
  const claimWhenVisible = () => {
    if (connection?.connected()) send(isVisible() ? CLAIM : RELEASE);
  };
  document.addEventListener("visibilitychange", claimWhenVisible);
  // The Device switching colour scheme swaps the palette in place: the screen and socket stay.
  const repaint = () => {
    terminal.options.theme = palette();
  };
  window.addEventListener(COLOR_SCHEME_CHANGED, repaint);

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
    blur: () => terminal.blur(),
    dispose() {
      disposed = true;
      document.removeEventListener("visibilitychange", claimWhenVisible);
      window.removeEventListener(COLOR_SCHEME_CHANGED, repaint);
      connection?.close();
      typedLine?.dispose();
      stopShiftEnter();
      stopTouchScroll();
      plainLinks.dispose();
      reports.dispose();
      terminal.dispose();
    },
  };
}
