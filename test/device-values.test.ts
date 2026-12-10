// @vitest-environment jsdom
/// <reference lib="dom" />
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What this Device keeps for the Owner's convenience (design language 3.9): Compose drafts,
 * the Session view and Smart typing. Each is stored with a version, and what was stored before
 * versions still reads, so the Owner's earlier choices carry over. Each test loads the modules
 * afresh, as a reload does.
 */

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");

describe("Compose drafts", () => {
  it("carry over from before versions, and are kept with a version", async () => {
    localStorage.setItem("k-factory.compose-drafts", '{"s1":"half a thought"}');
    const drafts = await import("../web/src/composeDraft.ts");
    expect(drafts.composeDraft("s1")).toBe("half a thought");

    drafts.setComposeDraft("s2", "another");
    expect(stored("k-factory.compose-drafts")).toEqual({
      v: 1,
      value: { s1: "half a thought", s2: "another" },
    });
  });

  it("keep a draft past the cap for the page only, and the others still", async () => {
    const drafts = await import("../web/src/composeDraft.ts");
    // A few pages of answers to a Grill are still kept across a reload.
    expect(drafts.COMPOSE_DRAFT_MAX_CHARS).toBeGreaterThanOrEqual(10_000);
    const long = "x".repeat(drafts.COMPOSE_DRAFT_MAX_CHARS + 1);
    drafts.setComposeDraft("s1", "short");
    drafts.setComposeDraft("s2", long);
    expect(drafts.composeDraft("s2")).toBe(long);
    expect(stored("k-factory.compose-drafts")).toEqual({ v: 1, value: { s1: "short" } });
  });
});

describe("the Session view", () => {
  it("carries over from before versions, and is kept with a version", async () => {
    localStorage.setItem("k-factory.session-view", "reading");
    const view = await import("../web/src/sessionView.ts");
    expect(view.openingView(false)).toBe("reading");

    view.chooseView("terminal");
    expect(stored("k-factory.session-view")).toEqual({ v: 1, value: "terminal" });
  });
});

describe("Smart typing", () => {
  it("carries over from before versions, and is kept with a version", async () => {
    localStorage.setItem("k-factory.smart-typing", '["s1"]');
    const smart = await import("../web/src/smartTyping.ts");
    smart.setSmartTyping("s2", false);
    expect(stored("k-factory.smart-typing")).toEqual({ v: 1, value: ["s1", "s2"] });
  });
});
