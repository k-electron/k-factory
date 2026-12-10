import { deviceValue, parsedJson, useDeviceValue } from "./deviceStorage.ts";

/**
 * What the Owner has written in a Session's Compose field and not sent (ticket 144): a draft
 * this Device keeps per Session in browser storage, so it outlives a reload (design language
 * 3.5). Nothing about it reaches the Host until it is sent or carried into the terminal.
 */

type Drafts = Readonly<Record<string, string>>;

/**
 * The longest draft kept across a reload, a few dozen pages of text. A longer one stays in the
 * field for the page, so one draft can't crowd the others out of the Device's small storage.
 */
export const COMPOSE_DRAFT_MAX_CHARS = 50_000;

/** Only drafts, by Session id, from what is stored. */
function readDrafts(value: unknown): Drafts | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

const drafts = deviceValue<Drafts>({
  name: "compose-drafts",
  version: 1,
  empty: {},
  read: readDrafts,
  readUnversioned: (stored) => readDrafts(parsedJson(stored)),
  write: (value) => {
    const kept = Object.entries(value).filter(
      ([, text]) => text.length <= COMPOSE_DRAFT_MAX_CHARS,
    );
    return kept.length === 0 ? undefined : Object.fromEntries(kept);
  },
});

/** The Session's draft, "" when there is none. */
export function useComposeDraft(sessionId: string): string {
  return useDeviceValue(drafts, (all) => all[sessionId] ?? "");
}

/** The Session's draft now, outside a render. */
export function composeDraft(sessionId: string): string {
  return drafts.get()[sessionId] ?? "";
}

/** Keeps `text` as the Session's draft; "" forgets it. */
export function setComposeDraft(sessionId: string, text: string): void {
  const all = drafts.get();
  if ((all[sessionId] ?? "") === text) return;
  const { [sessionId]: _old, ...rest } = all;
  drafts.set(text === "" ? rest : { ...rest, [sessionId]: text });
}

/** Forgets the drafts of Sessions that have gone. */
export function forgetComposeDraftsOfMissing(present: ReadonlySet<string>): void {
  const all = drafts.get();
  const kept = Object.entries(all).filter(([id]) => present.has(id));
  if (kept.length !== Object.keys(all).length) drafts.set(Object.fromEntries(kept));
}
