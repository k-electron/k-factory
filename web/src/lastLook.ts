import { useEffect, useRef, useState } from "react";
import type { AppState } from "../../src/shared/api.ts";
import { deviceValue } from "./deviceStorage.ts";
import { type Look, lookAt } from "./sinceLook.ts";

/**
 * This Device's last look at each Workspace (#350, design language 3.9): what it saw the last
 * time Home or the Workspace's board showed it, so Home's card can say what moved since. Kept
 * in browser storage, never on the Host; it goes when its Workspace goes.
 */

type Looks = Readonly<Record<string, Look>>;

const isIds = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((each) => typeof each === "string");

/** Only whole looks, by Workspace id, from what is stored. */
function readLooks(value: unknown): Looks | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  const looks: Record<string, Look> = {};
  for (const [id, look] of Object.entries(value)) {
    if (typeof look !== "object" || look === null) continue;
    const { moveAt, sessionAt, running } = look as Record<string, unknown>;
    if (typeof moveAt !== "number" || typeof sessionAt !== "number" || !isIds(running))
      continue;
    looks[id] = { moveAt, sessionAt, running };
  }
  return looks;
}

const looks = deviceValue<Looks>({
  name: "last-look",
  version: 1,
  empty: {},
  read: readLooks,
  write: (value) => (Object.keys(value).length === 0 ? undefined : value),
});

/** The looks kept now, outside a render. */
export const lastLooks = (): Looks => looks.get();

/** The looks kept, but only those of Workspaces in `present`. */
function lookedAt(present: ReadonlySet<string>): Record<string, Look> {
  return Object.fromEntries(
    Object.entries(looks.get()).filter(([id]) => present.has(id)),
  );
}

/** Drops the looks of Workspaces that have gone (design language 3.9). */
export function forgetLooksOfMissing(present: ReadonlySet<string>): void {
  const kept = lookedAt(present);
  if (Object.keys(kept).length !== Object.keys(looks.get()).length) looks.set(kept);
}

/** Keeps what `state` shows of each of `workspaceIds` as its look, and drops gone Workspaces'. */
function keepLooks(state: AppState, workspaceIds: readonly string[]): void {
  const present = new Set(state.workspaces.map((workspace) => workspace.id));
  const next = lookedAt(present);
  for (const id of workspaceIds) if (present.has(id)) next[id] = lookAt(state, id);
  looks.set(next);
}

/**
 * Takes the look at `workspaceIds` while the Owner can see them: on the page's first draw, with
 * each change from the Host, and when the page comes back into view, but never while it is
 * hidden (#350's grill, question 4).
 */
export function useKeepLook(state: AppState, workspaceIds: readonly string[]): void {
  const latest = useRef({ state, workspaceIds });
  latest.current = { state, workspaceIds };
  const key = workspaceIds.join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: the look follows each new state and set of Workspaces.
  useEffect(() => {
    if (document.visibilityState !== "visible") return;
    keepLooks(state, workspaceIds);
  }, [state, key]);
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      keepLooks(latest.current.state, latest.current.workspaceIds);
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);
}

/**
 * The looks as they were when the page first drew, before it took its own: what Home counts
 * "since" against for as long as it stays open.
 */
export function useLooksAtFirstDraw(): Looks {
  const [first] = useState(lastLooks);
  return first;
}
