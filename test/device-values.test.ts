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
    // A choice stored before the views were Chat and TUI (ticket 814) still opens its view.
    expect(view.openingView(false)).toBe("chat");

    view.chooseView("tui");
    expect(stored("k-factory.session-view")).toEqual({ v: 1, value: "tui" });
  });

  it("reads a versioned choice from before Chat and TUI as its view (ticket 814)", async () => {
    localStorage.setItem(
      "k-factory.session-view",
      JSON.stringify({ v: 1, value: "terminal" }),
    );
    const view = await import("../web/src/sessionView.ts");
    expect(view.openingView(true)).toBe("tui");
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

describe("Idea drafts (ticket 185)", () => {
  it("are kept per Workspace with a version, and an empty one is forgotten", async () => {
    const drafts = await import("../web/src/ideaDraft.ts");
    drafts.setIdeaDraft("w1", "Dark mode");
    drafts.setIdeaDraft("w2", "Search");
    expect(stored("k-factory.idea-drafts")).toEqual({
      v: 1,
      value: { w1: "Dark mode", w2: "Search" },
    });

    vi.resetModules();
    const reloaded = await import("../web/src/ideaDraft.ts");
    expect(reloaded.ideaDraft("w1")).toBe("Dark mode");
    reloaded.setIdeaDraft("w1", "");
    reloaded.setIdeaDraft("w2", "");
    expect(localStorage.getItem("k-factory.idea-drafts")).toBeNull();
  });

  it("keep one past the cap for the page only", async () => {
    const drafts = await import("../web/src/ideaDraft.ts");
    // A title is a line; a few paragraphs pasted by mistake still fit.
    expect(drafts.IDEA_DRAFT_MAX_CHARS).toBeGreaterThanOrEqual(1_000);
    const long = "x".repeat(drafts.IDEA_DRAFT_MAX_CHARS + 1);
    drafts.setIdeaDraft("w1", "short");
    drafts.setIdeaDraft("w2", long);
    expect(drafts.ideaDraft("w2")).toBe(long);
    expect(stored("k-factory.idea-drafts")).toEqual({ v: 1, value: { w1: "short" } });
  });

  it("go with their Workspace", async () => {
    const drafts = await import("../web/src/ideaDraft.ts");
    drafts.setIdeaDraft("w1", "Dark mode");
    drafts.setIdeaDraft("w2", "Search");
    drafts.forgetIdeaDraftsOfMissing(new Set(["w2"]));
    expect(drafts.ideaDraft("w1")).toBe("");
    expect(stored("k-factory.idea-drafts")).toEqual({ v: 1, value: { w2: "Search" } });
  });
});

describe("open Done stops (ticket 185)", () => {
  it("start folded, and an opened one stays open per Workspace and line", async () => {
    const done = await import("../web/src/doneOpen.ts");
    expect(done.isDoneOpen("w1", "f1")).toBe(false);
    done.setDoneOpen("w1", "f1", true);
    expect(stored("k-factory.done-open")).toEqual({ v: 1, value: { w1: ["f1"] } });

    vi.resetModules();
    const reloaded = await import("../web/src/doneOpen.ts");
    expect(reloaded.isDoneOpen("w1", "f1")).toBe(true);
    expect(reloaded.isDoneOpen("w1", "f2")).toBe(false);
    expect(reloaded.isDoneOpen("w2", "f1")).toBe(false);

    reloaded.setDoneOpen("w1", "f1", false);
    expect(reloaded.isDoneOpen("w1", "f1")).toBe(false);
    expect(localStorage.getItem("k-factory.done-open")).toBeNull();
  });

  it("go with their Workspace or Flow", async () => {
    const done = await import("../web/src/doneOpen.ts");
    done.setDoneOpen("w1", "f1", true);
    done.setDoneOpen("w1", "f2", true);
    done.setDoneOpen("w2", "f1", true);
    done.forgetDoneOpenOfMissing(new Set(["w1"]), new Set(["f2"]));
    expect(stored("k-factory.done-open")).toEqual({ v: 1, value: { w1: ["f2"] } });
  });
});

describe("edits held while the Host is lost (ticket 226)", () => {
  const title = { on: "idea", id: "i1", field: "title" } as const;
  const notes = { on: "idea", id: "i1", field: "notes" } as const;
  const workspaceName = { on: "workspace", id: "w1", field: "name" } as const;

  it("outlive a reload, kept with a version, and an emptied field is an edit too", async () => {
    const held = await import("../web/src/heldEdits.ts");
    held.holdEdit(title, "Dark mode, everywhere");
    held.holdEdit(notes, "");
    expect(stored("k-factory.held-edits")).toEqual({
      v: 1,
      value: { "idea:title:i1": "Dark mode, everywhere", "idea:notes:i1": "" },
    });

    vi.resetModules();
    const reloaded = await import("../web/src/heldEdits.ts");
    expect(reloaded.heldEdit(title)).toBe("Dark mode, everywhere");
    expect(reloaded.heldEdit(notes)).toBe("");
    expect(reloaded.heldEdit(workspaceName)).toBeUndefined();
  });

  it("are saved to the Host, each once, and a failed one stays held with why", async () => {
    const sent: { method: string; url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      sent.push({
        method: init.method ?? "GET",
        url,
        body: JSON.parse(String(init.body)),
      });
      return url.startsWith("/api/workspaces")
        ? new Response(JSON.stringify({ error: "That name is taken" }), { status: 409 })
        : new Response("{}", { status: 200 });
    });
    const held = await import("../web/src/heldEdits.ts");
    held.holdEdit(title, "Dark mode, everywhere");
    held.holdEdit(workspaceName, "beta");
    await Promise.all([held.saveHeldEdits(), held.saveHeldEdits()]);
    expect(sent).toEqual([
      { method: "PATCH", url: "/api/ideas/i1", body: { title: "Dark mode, everywhere" } },
      { method: "PATCH", url: "/api/workspaces/w1", body: { name: "beta" } },
    ]);
    expect(held.heldEdit(title)).toBeUndefined();
    expect(held.heldEdit(workspaceName)).toBe("beta");
    expect(held.heldFailure(workspaceName)).toBe("That name is taken");
    vi.unstubAllGlobals();
  });

  it("a Route's reason is saved as its reason, and kept across a reload (#897)", async () => {
    const sent: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      sent.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}", { status: 200 });
    });
    const reason = { on: "route", id: "r1", field: "reason" } as const;
    const held = await import("../web/src/heldEdits.ts");
    held.holdEdit(reason, "Questions left open");
    vi.resetModules();
    const reloaded = await import("../web/src/heldEdits.ts");
    expect(reloaded.heldEdit(reason)).toBe("Questions left open");
    await reloaded.saveHeldEdits();
    expect(sent).toEqual([
      { url: "/api/routes/r1", body: { reason: "Questions left open" } },
    ]);
    vi.unstubAllGlobals();
  });

  it("go with what they belong to", async () => {
    const held = await import("../web/src/heldEdits.ts");
    held.holdEdit(title, "Dark mode, everywhere");
    held.holdEdit(workspaceName, "beta");
    held.holdEdit({ on: "route", id: "r1", field: "name" }, "Needs work");
    held.forgetHeldEditsOfMissing({
      ideas: [],
      workspaces: [{ id: "w1" }],
      stages: [{ id: "s1", routes: [{ id: "r1" }] }],
      flows: [],
    });
    expect(stored("k-factory.held-edits")).toEqual({
      v: 1,
      value: { "workspace:name:w1": "beta", "route:name:r1": "Needs work" },
    });
  });
});

describe("the last look at each Workspace (#350)", () => {
  const look = { moveAt: 10, sessionAt: 5, running: ["s1"] };

  it("outlives a reload, kept with a version, and a damaged look is dropped", async () => {
    localStorage.setItem(
      "k-factory.last-look",
      JSON.stringify({ v: 1, value: { w1: look, w2: { moveAt: "soon" } } }),
    );
    const looks = await import("../web/src/lastLook.ts");
    expect(looks.lastLooks()).toEqual({ w1: look });
  });

  it("goes with its Workspace", async () => {
    localStorage.setItem(
      "k-factory.last-look",
      JSON.stringify({ v: 1, value: { w1: look, w2: look } }),
    );
    const looks = await import("../web/src/lastLook.ts");
    looks.forgetLooksOfMissing(new Set(["w1"]));
    expect(stored("k-factory.last-look")).toEqual({ v: 1, value: { w1: look } });
    looks.forgetLooksOfMissing(new Set());
    expect(localStorage.getItem("k-factory.last-look")).toBeNull();
  });
});
