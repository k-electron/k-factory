import { useSyncExternalStore } from "react";

/**
 * What the Owner has written in a Session's Compose field and not sent (ticket 144): a draft
 * this Device keeps per Session in browser storage, so it outlives a reload (design language
 * 3.5). Nothing about it reaches the Host until it is sent or carried into the terminal.
 */

const KEY = "k-factory.compose-drafts";

type Drafts = Readonly<Record<string, string>>;

function load(): Drafts {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

function save(next: Drafts): void {
  try {
    if (Object.keys(next).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the draft just doesn't survive a reload.
  }
}

let drafts = load();
const listeners = new Set<() => void>();

function setDrafts(next: Drafts): void {
  drafts = next;
  save(drafts);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The Session's draft, "" when there is none. */
export function useComposeDraft(sessionId: string): string {
  return useSyncExternalStore(subscribe, () => drafts[sessionId] ?? "");
}

/** The Session's draft now, outside a render. */
export function composeDraft(sessionId: string): string {
  return drafts[sessionId] ?? "";
}

/** Keeps `text` as the Session's draft; "" forgets it. */
export function setComposeDraft(sessionId: string, text: string): void {
  if ((drafts[sessionId] ?? "") === text) return;
  const { [sessionId]: _old, ...rest } = drafts;
  setDrafts(text === "" ? rest : { ...rest, [sessionId]: text });
}

/** Forgets the drafts of Sessions that have gone. */
export function forgetComposeDraftsOfMissing(present: ReadonlySet<string>): void {
  const kept = Object.entries(drafts).filter(([id]) => present.has(id));
  if (kept.length !== Object.keys(drafts).length) setDrafts(Object.fromEntries(kept));
}
