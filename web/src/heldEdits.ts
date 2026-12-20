import { failureMessage } from "./action.ts";
import { api } from "./api.ts";
import { deviceValue, useDeviceValue } from "./deviceStorage.ts";

/**
 * Edits the Owner left while the Host couldn't be reached (ticket 226): a field that saves on its
 * own holds what was typed here rather than sending it to fail, and it is saved once the Host
 * answers, whatever page is open by then. Each is kept on this Device until it is saved (design
 * language 3.5, 3.9), so closing the sheet or a reload loses nothing. The held edit wins over a
 * value another Device saved meanwhile: it is the Owner's latest edit here, and the field has
 * shown it as waiting to be saved all along (ADR 0050).
 */

/** Which saved text a field edits: what it belongs to, and which of its texts. */
export type SavedText =
  | { on: "idea"; id: string; field: "title" | "notes" | "issue" }
  | { on: "workspace"; id: string; field: "name" }
  | { on: "route"; id: string; field: "name" | "reason" }
  | { on: "stage"; id: string; field: "name" | "prompt" | "returnPrompt" }
  | { on: "flow"; id: string; field: "description" };

/** Saves `text` to the Host as the text `at` names. */
export function saveText(at: SavedText, text: string): Promise<unknown> {
  switch (at.on) {
    case "idea":
      return api.updateIdea(at.id, { [at.field]: text });
    case "workspace":
      return api.renameWorkspace(at.id, text);
    case "route":
      return api.updateRoute(at.id, { [at.field]: text });
    case "stage":
      return api.updateStage(at.id, { [at.field]: text });
    case "flow":
      return api.updateFlow(at.id, { description: text });
  }
}

/**
 * The longest held edit kept across a reload: a Prompt of a few pages. A longer one is held for
 * the page only, and still saved once the Host answers.
 */
const HELD_EDIT_MAX_CHARS = 20_000;

type ByKey = Readonly<Record<string, string>>;

/** Each kind of saved text's fields, for reading keys back from storage. */
const FIELDS: Readonly<Record<SavedText["on"], readonly string[]>> = {
  idea: ["title", "notes", "issue"],
  workspace: ["name"],
  route: ["name", "reason"],
  stage: ["name", "prompt", "returnPrompt"],
  flow: ["description"],
};

/** The key a held edit is stored under: `on:field:id`, the id last since only it is free text. */
const keyOf = (at: SavedText): string => `${at.on}:${at.field}:${at.id}`;

function savedTextOf(key: string): SavedText | undefined {
  const [on, field, ...rest] = key.split(":");
  const id = rest.join(":");
  const at = { on, field, id } as SavedText;
  return id && FIELDS[at.on]?.includes(at.field) ? at : undefined;
}

const held = deviceValue<ByKey>({
  name: "held-edits",
  version: 1,
  empty: {},
  read: (value) => {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return undefined;
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === "string" && savedTextOf(entry[0]) !== undefined,
      ),
    );
  },
  write: (value) => {
    const kept = Object.entries(value).filter(
      ([, text]) => text.length <= HELD_EDIT_MAX_CHARS,
    );
    return kept.length === 0 ? undefined : Object.fromEntries(kept);
  },
});

/** Why the last save of a held edit failed, by key, for this page only. */
let failures: ByKey = {};
const failureListeners = new Set<() => void>();
const failuresStore = {
  get: () => failures,
  set(next: ByKey) {
    failures = next;
    for (const listener of failureListeners) listener();
  },
  subscribe(listener: () => void) {
    failureListeners.add(listener);
    return () => failureListeners.delete(listener);
  },
};

function without(record: ByKey, key: string): ByKey {
  const { [key]: _gone, ...rest } = record;
  return rest;
}

/** Holds `text` for `at` until the Host answers; it replaces what was held before. */
export function holdEdit(at: SavedText, text: string): void {
  const key = keyOf(at);
  held.set({ ...held.get(), [key]: text });
  if (key in failures) failuresStore.set(without(failures, key));
}

/** What is held for `at` now, outside a render; undefined when nothing is. */
export const heldEdit = (at: SavedText): string | undefined => held.get()[keyOf(at)];

/** What is held for `at`, drawn again as it changes. */
export const useHeldEdit = (at: SavedText): string | undefined =>
  useDeviceValue(held, (all) => all[keyOf(at)]);

/** Lets go of what is held for `at`, as when the field sends a newer text itself. */
export function releaseEdit(at: SavedText): void {
  const key = keyOf(at);
  if (key in held.get()) held.set(without(held.get(), key));
  if (key in failures) failuresStore.set(without(failures, key));
}

/** Why saving what is held for `at` failed, once the Host answered; undefined otherwise. */
export const heldFailure = (at: SavedText): string | undefined => failures[keyOf(at)];

/** Why saving what is held for `at` failed, drawn again as it changes. */
export const useHeldFailure = (at: SavedText): string | undefined =>
  useDeviceValue(failuresStore, (all) => all[keyOf(at)]);

/** The held edits being saved now, so a second call doesn't send one again. */
const sending = new Set<string>();

/**
 * Saves every held edit, each once, and lets go of each that saved. One whose save failed stays
 * held, with why, so its field keeps the text and says so (design language 3.10).
 */
export async function saveHeldEdits(): Promise<void> {
  await Promise.all(
    Object.entries(held.get()).map(async ([key, text]) => {
      const at = savedTextOf(key);
      if (!at || sending.has(key)) return;
      sending.add(key);
      try {
        await saveText(at, text);
        // A newer edit held meanwhile still waits for its own save.
        if (held.get()[key] === text) held.set(without(held.get(), key));
      } catch (caught) {
        if (held.get()[key] === text)
          failuresStore.set({ ...failures, [key]: failureMessage(caught) });
      } finally {
        sending.delete(key);
      }
    }),
  );
}

/** Forgets the held edits of Ideas, Workspaces, Routes, Stages and Flows that have gone. */
export function forgetHeldEditsOfMissing(state: {
  ideas: readonly { id: string }[];
  workspaces: readonly { id: string }[];
  stages: readonly { id: string; routes: readonly { id: string }[] }[];
  flows: readonly { id: string }[];
}): void {
  const present: Record<SavedText["on"], Set<string>> = {
    idea: new Set(state.ideas.map((idea) => idea.id)),
    workspace: new Set(state.workspaces.map((workspace) => workspace.id)),
    stage: new Set(state.stages.map((stage) => stage.id)),
    route: new Set(
      state.stages.flatMap((stage) => stage.routes.map((route) => route.id)),
    ),
    flow: new Set(state.flows.map((flow) => flow.id)),
  };
  const all = held.get();
  const kept = Object.entries(all).filter(([key]) => {
    const at = savedTextOf(key);
    return at !== undefined && present[at.on].has(at.id);
  });
  if (kept.length !== Object.keys(all).length) held.set(Object.fromEntries(kept));
}
