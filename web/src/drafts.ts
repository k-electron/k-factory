import { deviceValue, parsedJson, useDeviceValue } from "./deviceStorage.ts";

/**
 * Text the Owner has typed into a field and not yet saved or sent, kept on this Device by the
 * id of what the field belongs to, so it outlives a reload (design language 3.9). Each draft
 * has a length past which it stays in the field for the page only, so one draft can't crowd
 * the others out of the Device's small storage. Drafts go when what they belong to goes.
 */
export interface Drafts {
  /** The draft for `id`, "" when there is none, drawn again as it changes. */
  use(id: string): string;
  /** The draft for `id` now, outside a render. */
  get(id: string): string;
  /** Keeps `text` as the draft for `id`; "" forgets it. */
  set(id: string, text: string): void;
  /** Forgets the drafts whose id isn't in `present`. */
  forgetMissing(present: ReadonlySet<string>): void;
}

type ById = Readonly<Record<string, string>>;

/** Only drafts, by id, from what is stored. */
function readDrafts(value: unknown): ById | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

/** Drafts kept under `k-factory.<name>`, each up to `maxChars` across a reload. */
export function draftsById({
  name,
  maxChars,
}: {
  name: string;
  maxChars: number;
}): Drafts {
  const all = deviceValue<ById>({
    name,
    version: 1,
    empty: {},
    read: readDrafts,
    // Before versions, drafts were stored bare.
    readUnversioned: (stored) => readDrafts(parsedJson(stored)),
    write: (value) => {
      const kept = Object.entries(value).filter(([, text]) => text.length <= maxChars);
      return kept.length === 0 ? undefined : Object.fromEntries(kept);
    },
  });
  return {
    use: (id) => useDeviceValue(all, (drafts) => drafts[id] ?? ""),
    get: (id) => all.get()[id] ?? "",
    set(id, text) {
      const drafts = all.get();
      if ((drafts[id] ?? "") === text) return;
      const { [id]: _old, ...rest } = drafts;
      all.set(text === "" ? rest : { ...rest, [id]: text });
    },
    forgetMissing(present) {
      const drafts = all.get();
      const kept = Object.entries(drafts).filter(([id]) => present.has(id));
      if (kept.length !== Object.keys(drafts).length) all.set(Object.fromEntries(kept));
    },
  };
}
