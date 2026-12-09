/**
 * The browser end of a terminal socket: xterm.js shows what tmux sends, and keystrokes and
 * size changes go back. It reconnects after a dropped connection while the Session runs.
 */
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import {
  TERMINAL_PATH,
  TERMINAL_SESSION_ENDED,
  type TerminalClientMessage,
} from "../../src/shared/api.ts";

export interface TerminalConnection {
  /** Sends keystrokes as if typed. */
  type(data: string): void;
  fit(): void;
  focus(): void;
  dispose(): void;
}

export function connectTerminal(
  element: HTMLElement,
  sessionId: string,
  onEnded: () => void,
): TerminalConnection {
  const terminal = new Terminal({
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: 13,
    cursorBlink: true,
    scrollback: 0, // tmux owns the history (ADR-0001).
    theme: { background: "#161616", foreground: "#eaeaea" },
    allowProposedApi: true,
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.open(element);
  fit.fit();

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
  connect();

  terminal.onData((data) => send({ type: "input", data }));
  terminal.onResize(({ cols, rows }) => send({ type: "resize", cols, rows }));

  return {
    type: (data) => send({ type: "input", data }),
    fit: () => fit.fit(),
    focus: () => terminal.focus(),
    dispose() {
      disposed = true;
      window.clearTimeout(retry);
      socket?.close();
      terminal.dispose();
    },
  };
}
