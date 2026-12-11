import { deviceValue, useDeviceValue } from "./deviceStorage.ts";

/**
 * Which Done stops the Owner has opened (ticket 185): Done starts folded, and this Device keeps
 * the ones opened, per Workspace and per Flow's line, so a reload opens them again (design
 * language 3.9). Only the open ones are stored; a line is named as the board names it.
 */

type OpenLines = Readonly<Record<string, readonly string[]>>;

/** Only lists of line names, by Workspace id, from what is stored. */
function readOpen(value: unknown): OpenLines | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
      .map(([id, lines]) => [id, lines.filter((line) => typeof line === "string")]),
  );
}

const open = deviceValue<OpenLines>({
  name: "done-open",
  version: 1,
  empty: {},
  read: readOpen,
  write: (value) => {
    const kept = Object.entries(value).filter(([, lines]) => lines.length > 0);
    return kept.length === 0 ? undefined : Object.fromEntries(kept);
  },
});

const NONE: readonly string[] = [];

/** The lines the Workspace's Done is open on, drawn again as they change. */
export function useDoneOpenLines(workspaceId: string): readonly string[] {
  return useDeviceValue(open, (all) => all[workspaceId] ?? NONE);
}

/** Whether the Workspace's Done is open on `line` now, outside a render. */
export function isDoneOpen(workspaceId: string, line: string): boolean {
  return open.get()[workspaceId]?.includes(line) ?? false;
}

/** Opens or folds the Workspace's Done on `line`. */
export function setDoneOpen(workspaceId: string, line: string, isOpen: boolean): void {
  if (isDoneOpen(workspaceId, line) === isOpen) return;
  const all = open.get();
  const others = (all[workspaceId] ?? []).filter((each) => each !== line);
  open.set({ ...all, [workspaceId]: isOpen ? [...others, line] : others });
}

/** Forgets what is open in Workspaces, or on lines, that have gone. */
export function forgetDoneOpenOfMissing(
  workspaces: ReadonlySet<string>,
  lines: ReadonlySet<string>,
): void {
  const all = open.get();
  const kept = Object.entries(all)
    .filter(([id]) => workspaces.has(id))
    .map(([id, opened]) => [id, opened.filter((line) => lines.has(line))] as const);
  const same =
    kept.length === Object.keys(all).length &&
    kept.every(([id, opened]) => opened.length === all[id]?.length);
  if (!same) open.set(Object.fromEntries(kept));
}
