import type { IBufferCellPosition, ILink, ILinkProvider, Terminal } from "@xterm/xterm";

/** A web address found in a line of text, with the columns it spans (end exclusive). */
export interface FoundAddress {
  address: string;
  start: number;
  end: number;
}

/** Whether `text` is an http or https address: the only links the terminal opens. */
export function isLinkAddress(text: string): boolean {
  try {
    const url = new URL(text);
    return (url.protocol === "http:" || url.protocol === "https:") && url.host !== "";
  } catch {
    return false;
  }
}

/** The Host's own loopback, as a dev server prints its address. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Where a link opens: an address on the Host's own loopback, with a port, opens through
 * k-factory's Preview (ticket 654, ADR 0064), since the phone's own loopback has nothing on
 * it; any other address opens as it is.
 */
export function linkTarget(address: string): string {
  const url = new URL(address);
  if (!LOOPBACK.has(url.hostname) || url.port === "") return address;
  return `/preview/${url.port}${url.pathname}${url.search}${url.hash}`;
}

/** Opens `address` in a new tab that can't reach back to k-factory, as the Reading view does. */
export function openLink(address: string): void {
  window.open(linkTarget(address), "_blank", "noopener,noreferrer");
}

const CANDIDATE = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING = /[.,;:!?'"\]}>]+$/;

/** Drops punctuation that ends a sentence rather than the address, and an unmatched `)`. */
function trimmed(text: string): string {
  let address = text;
  for (;;) {
    const before = address;
    address = address.replace(TRAILING, "");
    const opens = address.split("(").length;
    const closes = address.split(")").length;
    if (address.endsWith(")") && closes > opens) address = address.slice(0, -1);
    if (address === before) return address;
  }
}

/** The http and https addresses written out in one line of plain text. */
export function addressesIn(line: string): FoundAddress[] {
  const found: FoundAddress[] = [];
  for (const match of line.matchAll(CANDIDATE)) {
    const address = trimmed(match[0]);
    if (!isLinkAddress(address)) continue;
    found.push({ address, start: match.index, end: match.index + address.length });
  }
  return found;
}

/**
 * Finds addresses written out as plain text, one buffer line at a time. A wide character
 * takes two columns, so each character keeps the column it starts in.
 */
export function plainTextLinks(terminal: Terminal): ILinkProvider {
  return {
    provideLinks(y, callback) {
      const line = terminal.buffer.active.getLine(y - 1);
      if (!line) return callback(undefined);
      let text = "";
      const columns: number[] = [];
      for (let x = 0; x < line.length; x++) {
        const cell = line.getCell(x);
        if (!cell || cell.getWidth() === 0) continue;
        const chars = cell.getChars() || " ";
        for (let i = 0; i < chars.length; i++) columns.push(x);
        text += chars;
      }
      const links: ILink[] = addressesIn(text).map(({ address, start, end }) => ({
        range: {
          start: { x: (columns[start] ?? 0) + 1, y },
          end: { x: (columns[end - 1] ?? 0) + 1, y },
        },
        text: address,
        activate: (event) => {
          if (opensOnClick(event)) openLink(address);
        },
      }));
      callback(links.length > 0 ? links : undefined);
    },
  };
}

const onMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** On a desktop a plain click stays tmux's; Cmd-click (Ctrl-click off a Mac) opens a link. */
export function opensOnClick(event: MouseEvent): boolean {
  return onMac ? event.metaKey : event.ctrlKey;
}

/** The buffer cell under a point on the screen, 1-based as xterm.js counts them. */
export function cellAt(
  terminal: Terminal,
  point: { clientX: number; clientY: number },
): IBufferCellPosition | undefined {
  const screen = terminal.element?.querySelector(".xterm-screen");
  if (!screen) return undefined;
  const box = screen.getBoundingClientRect();
  const column = Math.floor(((point.clientX - box.left) / box.width) * terminal.cols);
  const row = Math.floor(((point.clientY - box.top) / box.height) * terminal.rows);
  if (column < 0 || column >= terminal.cols || row < 0 || row >= terminal.rows)
    return undefined;
  return { x: column + 1, y: terminal.buffer.active.viewportY + row + 1 };
}

const before = (a: IBufferCellPosition, b: IBufferCellPosition) =>
  a.y < b.y || (a.y === b.y && a.x <= b.x);

interface LinkInternals {
  _core?: { _linkProviderService?: { linkProviders?: ILinkProvider[] } };
}
let warned = false;

/**
 * The link at `cell`, from every provider the terminal has: its own for `OSC 8` hyperlinks
 * and ours for plain text. xterm.js asks them only under a mouse, so a tap asks them
 * directly, through internals k-bench reads the same way.
 */
export function linkAt(terminal: Terminal, cell: IBufferCellPosition): ILink | undefined {
  const providers = (terminal as unknown as LinkInternals)._core?._linkProviderService
    ?.linkProviders;
  if (!Array.isArray(providers)) {
    if (!warned) console.warn("k-factory: xterm.js no longer lists its link providers");
    warned = true;
    return undefined;
  }
  let found: ILink | undefined;
  for (const provider of providers) {
    // Both providers answer at once; one that answers later is too late for this tap.
    provider.provideLinks(cell.y, (links) => {
      found ??= links?.find(
        (link) => before(link.range.start, cell) && before(cell, link.range.end),
      );
    });
    if (found) break;
  }
  return found;
}

/** A tap on a link opens it and reports that it did, so the tap goes no further. */
export function tapOpensLink(terminal: Terminal) {
  return (point: { clientX: number; clientY: number }): boolean => {
    const cell = cellAt(terminal, point);
    const link = cell && linkAt(terminal, cell);
    if (!link || !isLinkAddress(link.text)) return false;
    openLink(link.text);
    return true;
  };
}
