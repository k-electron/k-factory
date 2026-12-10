import type { IDisposable, IEvent, Terminal } from "@xterm/xterm";

/**
 * Calls `listener` with everything the terminal sends, and whether it sent it by itself
 * (answers to tmux's queries) rather than for the Owner's key, paste or click. The server ends
 * Waiting only for the Owner's own input (#5, ADR 0020). xterm.js knows which, but says so
 * only internally: its core fires `onUserInput` just before `onData` for the Owner's input.
 * Ported from k-bench, which reads the same internal; this is the one place k-factory does, so
 * an xterm.js upgrade means checking here. Should it move, this warns and everything counts as
 * the Owner's (and e2e/attention-terminal-phone.spec.ts fails).
 */
export function onTerminalInput(
  terminal: Terminal,
  listener: (data: string, automatic: boolean) => void,
): IDisposable {
  const internals = terminal as unknown as {
    _core?: { coreService?: { onUserInput?: IEvent<void> } };
  };
  const onUserInput = internals._core?.coreService?.onUserInput;
  if (!onUserInput) {
    console.warn("xterm.js no longer reports user input; treating all input as typed");
    return terminal.onData((data) => listener(data, false));
  }
  let fromOwner = false;
  const owner = onUserInput(() => {
    fromOwner = true;
  });
  const sent = terminal.onData((data) => {
    const automatic = !fromOwner;
    fromOwner = false;
    listener(data, automatic);
  });
  return {
    dispose: () => {
      owner.dispose();
      sent.dispose();
    },
  };
}
