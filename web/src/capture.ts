import { deviceValue } from "./deviceStorage.ts";
import { ideaDraft, setIdeaDraft } from "./ideaDraft.ts";

/**
 * The capture's memory on this Device (ticket 432, Storyboard 20; ticket 369's grill questions 3 and
 * 6): which Workspace an Idea was last added to, from the capture or a board's field alike, so
 * the capture opens on it; and how words typed in the capture follow its Workspace Select.
 */

const lastAdded = deviceValue<string | null>({
  name: "last-added-workspace",
  version: 1,
  empty: null,
  read: (value) => (typeof value === "string" ? value : undefined),
  write: (value) => value ?? undefined,
});

/** Keeps `workspaceId` as the Workspace this Device last added an Idea to. */
export const rememberAdded = (workspaceId: string): void => lastAdded.set(workspaceId);

/**
 * The Workspace the capture opens on, on Home: the one this Device last added an Idea to while
 * it is still there, else the first of `workspaces` (Home's first card); none with none.
 */
export function likelyWorkspace(
  workspaces: readonly { id: string }[],
): string | undefined {
  const last = lastAdded.get();
  return workspaces.find((each) => each.id === last)?.id ?? workspaces[0]?.id;
}

/**
 * Moves what is typed in the capture from one Workspace's draft to another's as the Select
 * changes, after any draft the picked one had, so nothing typed is lost (principle 8). With
 * nothing typed, the picked Workspace's draft stays as it was.
 */
export function carryDraft(from: string, to: string): void {
  const typed = ideaDraft(from);
  if (typed.trim() === "" || from === to) return;
  setIdeaDraft(to, [ideaDraft(to), typed].filter((text) => text.trim() !== "").join(" "));
  setIdeaDraft(from, "");
}
