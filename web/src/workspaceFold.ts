/**
 * A fold on a Workspace's board that this Device keeps open or folded, Workspace by Workspace
 * (design language 3.9): it starts folded, a reload opens it again where the Owner opened it,
 * and a Workspace that has gone is forgotten.
 */
import { deviceValue, useDeviceValue } from "./deviceStorage.ts";

/** One fold's place on this Device: the Workspaces where it is open. */
export interface WorkspaceFold {
  /** Whether the Workspace's fold is open now. */
  isOpen: (workspaceId: string) => boolean;
  /** The same, drawn again as it changes. */
  useOpen: (workspaceId: string) => boolean;
  /** Opens or folds it. */
  setOpen: (workspaceId: string, isOpen: boolean) => void;
  /** Forgets the Workspaces that have gone. */
  forgetMissing: (workspaces: ReadonlySet<string>) => void;
}

/** The fold kept under `name`. */
export function workspaceFold(name: string): WorkspaceFold {
  const open = deviceValue<readonly string[]>({
    name,
    version: 1,
    empty: [],
    read: (value) =>
      Array.isArray(value) ? value.filter((id) => typeof id === "string") : undefined,
    write: (value) => (value.length === 0 ? undefined : [...value]),
  });
  return {
    isOpen: (workspaceId) => open.get().includes(workspaceId),
    useOpen: (workspaceId) => useDeviceValue(open, (all) => all.includes(workspaceId)),
    setOpen: (workspaceId, isOpen) => {
      const others = open.get().filter((id) => id !== workspaceId);
      open.set(isOpen ? [...others, workspaceId] : others);
    },
    forgetMissing: (workspaces) => {
      const all = open.get();
      const kept = all.filter((id) => workspaces.has(id));
      if (kept.length !== all.length) open.set(kept);
    },
  };
}
