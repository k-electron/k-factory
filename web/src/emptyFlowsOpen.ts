/**
 * Which Workspaces' boards show their empty Flows on a wide screen (ticket 500, #258): the fold
 * starts folded, and this Device keeps the Workspaces where the Owner opened it (design language
 * 3.9), so a reload opens it again.
 */
import { deviceValue, useDeviceValue } from "./deviceStorage.ts";

const open = deviceValue<readonly string[]>({
  name: "empty-flows-open",
  version: 1,
  empty: [],
  read: (value) =>
    Array.isArray(value) ? value.filter((id) => typeof id === "string") : undefined,
  write: (value) => (value.length === 0 ? undefined : [...value]),
});

/** Whether the Workspace's empty Flows are open, drawn again as it changes. */
export function useEmptyFlowsOpen(workspaceId: string): boolean {
  return useDeviceValue(open, (all) => all.includes(workspaceId));
}

/** Opens or folds the Workspace's empty Flows. */
export function setEmptyFlowsOpen(workspaceId: string, isOpen: boolean): void {
  const others = open.get().filter((id) => id !== workspaceId);
  open.set(isOpen ? [...others, workspaceId] : others);
}

/** Forgets the Workspaces that have gone. */
export function forgetEmptyFlowsOpenOfMissing(workspaces: ReadonlySet<string>): void {
  const all = open.get();
  const kept = all.filter((id) => workspaces.has(id));
  if (kept.length !== all.length) open.set(kept);
}
