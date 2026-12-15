import { expect, test } from "vitest";
import type { Session } from "../src/shared/api.ts";
import type { NeedsYouRow } from "../web/src/attention.ts";
import { nextNeedingYou, SHORTCUTS, shortcutOf } from "../web/src/shortcuts.ts";

/** Ticket 186: the keys a fine pointer's keyboard has for the frequent jobs. */

const press = (key: string, more: Partial<Parameters<typeof shortcutOf>[0]> = {}) =>
  shortcutOf({ key, ctrlKey: false, metaKey: false, altKey: false, ...more });

test("U goes up, N to the next thing that needs you, V switches the view, C captures", () => {
  expect(press("u")).toBe("up");
  expect(press("n")).toBe("next");
  expect(press("v")).toBe("view");
  expect(press("c")).toBe("capture");
  // Caps Lock or Shift still means the same key.
  expect(press("N")).toBe("next");
  expect(press("x")).toBeUndefined();
  expect(press("Enter")).toBeUndefined();
});

test("a key held with Ctrl, Cmd or Alt is the browser's, and a repeat or a composing key is none", () => {
  expect(press("n", { ctrlKey: true })).toBeUndefined();
  expect(press("n", { metaKey: true })).toBeUndefined();
  expect(press("n", { altKey: true })).toBeUndefined();
  expect(press("n", { repeat: true })).toBeUndefined();
  expect(press("n", { isComposing: true })).toBeUndefined();
});

test("Settings lists each key with what it does, and Enter on a chip", () => {
  expect(SHORTCUTS.map((each) => each.keys)).toEqual(["U", "N", "V", "C", "Enter"]);
  for (const each of SHORTCUTS) expect(each.does.length).toBeGreaterThan(0);
});

const row = (id: string): NeedsYouRow =>
  ({ kind: "waiting", session: { id } as Session }) as unknown as NeedsYouRow;

test("N opens the first row, or from a Session in the list the one after it, going round", () => {
  const rows = [row("a"), row("b"), row("c")];
  expect(nextNeedingYou(rows)?.session.id).toBe("a");
  expect(nextNeedingYou(rows, "elsewhere")?.session.id).toBe("a");
  expect(nextNeedingYou(rows, "a")?.session.id).toBe("b");
  expect(nextNeedingYou(rows, "c")?.session.id).toBe("a");
  // Only this Session needs the Owner: nothing else to open.
  expect(nextNeedingYou([row("a")], "a")).toBeUndefined();
  expect(nextNeedingYou([])).toBeUndefined();
});
