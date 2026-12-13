import { useEffect, useState } from "react";
import type { AppState } from "../../src/shared/api.ts";
import { deviceValue } from "./deviceStorage.ts";
import { type Look, lookAt } from "./sinceLook.ts";

/**
 * This Device's last look at each Workspace (ticket 350, design language 3.9): what it saw the last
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
function looksOf(present: ReadonlySet<string>): Record<string, Look> {
  return Object.fromEntries(
    Object.entries(looks.get()).filter(([id]) => present.has(id)),
  );
}

/** Drops the looks of Workspaces that have gone (design language 3.9). */
export function forgetLooksOfMissing(present: ReadonlySet<string>): void {
  const kept = looksOf(present);
  if (Object.keys(kept).length !== Object.keys(looks.get()).length) looks.set(kept);
}

/** Keeps what `state` shows of each of `workspaceIds` as its look, and drops gone Workspaces'. */
function keepLooks(state: AppState, workspaceIds: readonly string[]): void {
  const present = new Set(state.workspaces.map((workspace) => workspace.id));
  const next = looksOf(present);
  for (const id of workspaceIds) if (present.has(id)) next[id] = lookAt(state, id);
  looks.set(next);
}

/**
 * Which visit to the page this is: it counts up each time the page comes back into view after
 * being hidden (the phone locked, another app). Coming back is a new visit, so Home counts what
 * moved while the page was hidden (ticket 350's grill, question 4).
 */
export function useVisit(): number {
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === "visible") setVisit((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return visit;
}

/**
 * Takes the look at `workspaceIds` while the Owner can see them: after each visit's first draw
 * and with each change from the Host, but never while the page is hidden (ticket 350's grill,
 * question 4). It runs after the page has drawn, so the page reads the looks first.
 */
export function useKeepLook(
  state: AppState,
  workspaceIds: readonly string[],
  visit: number,
): void {
  const key = workspaceIds.join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: the look follows each new state, set of Workspaces and visit.
  useEffect(() => {
    if (document.visibilityState !== "visible") return;
    keepLooks(state, workspaceIds);
  }, [state, key, visit]);
}

/**
 * The looks as they were when this visit to the page first drew, before it took its own: what
 * Home counts "since" against until the next visit.
 */
export function useLooksOfVisit(visit: number): Looks {
  return useOncePerVisit(visit, lastLooks);
}

/** `make()` as it was on this visit's first draw, worked out again on the next visit only. */
export function useOncePerVisit<T>(visit: number, make: () => T): T {
  const [held, setHeld] = useState(() => ({ visit, value: make() }));
  if (held.visit === visit) return held.value;
  const next = { visit, value: make() };
  setHeld(next);
  return next.value;
}
