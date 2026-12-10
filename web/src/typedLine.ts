/**
 * Whether the Owner has started a line in a Session's terminal: typed into Claude Code's input
 * since its last Enter (ticket 144). k-factory doesn't read the screen (ADR 0020), so it follows
 * what the Owner sent instead. A started line joins the next message the Compose field sends,
 * and the Reading view says so.
 */

const PASTE_START = "\x1b[200~";
const PASTE_END = "\x1b[201~";

/**
 * What follows Escape in a key that types nothing: arrows, function keys, mouse reports from
 * scrolling. Escape on its own types nothing either.
 */
const ESCAPED = /^(?:\[[0-9;<?>]*[ -/]*[@-~]|O.)/;

/** Whether a line is started after the Owner sends `data`, given whether one was before. */
export function lineStartedAfter(started: boolean, data: string): boolean {
  let line = started;
  let at = 0;
  while (at < data.length) {
    if (data.startsWith(PASTE_START, at)) {
      // A paste is typing, whatever it holds: its line breaks don't press Enter.
      const end = data.indexOf(PASTE_END, at);
      line = true;
      at = end === -1 ? data.length : end + PASTE_END.length;
      continue;
    }
    if (data[at] === "\x1b") {
      at += 1 + (ESCAPED.exec(data.slice(at + 1))?.[0].length ?? 0);
      continue;
    }
    const char = data[at] ?? "";
    // Enter sends the line; Ctrl+C empties Claude Code's input.
    if (char === "\r" || char === "\x03") line = false;
    else if (char === "\n" || (char >= " " && char !== "\x7f")) line = true;
    at += 1;
  }
  return line;
}
