import { describe, expect, test } from "vitest";
import {
  pageOf,
  parseRoute,
  routePath,
  sessionParent,
  stepBetween,
} from "../web/src/route.ts";

describe("Settings' addresses (ticket 181)", () => {
  test("a Stage's editor has its own address under Settings", () => {
    expect(parseRoute("/settings/stages/stage-1")).toEqual({
      page: "settings",
      stageId: "stage-1",
    });
    expect(routePath({ page: "settings", stageId: "stage-1" })).toBe(
      "/settings/stages/stage-1",
    );
  });

  test("Settings itself and the Design page keep theirs", () => {
    expect(parseRoute("/settings")).toEqual({ page: "settings" });
    expect(routePath({ page: "settings" })).toBe("/settings");
    expect(parseRoute("/settings/design")).toEqual({ page: "design" });
  });

  test("Settings' tab is in its address, and an unknown one names none (ticket 359)", () => {
    expect(parseRoute("/settings?tab=k-factory")).toEqual({
      page: "settings",
      tab: "k-factory",
    });
    expect(parseRoute("/settings?tab=pipeline")).toEqual({
      page: "settings",
      tab: "pipeline",
    });
    expect(parseRoute("/settings?tab=stages")).toEqual({ page: "settings" });
    expect(routePath({ page: "settings", tab: "k-factory" })).toBe(
      "/settings?tab=k-factory",
    );
  });

  test("an address under stages with no Stage is Settings", () => {
    expect(parseRoute("/settings/stages")).toEqual({ page: "settings" });
    expect(parseRoute("/settings/stages/")).toEqual({ page: "settings" });
  });
});

describe("An Idea's addresses on its board (ticket 267)", () => {
  test("an Idea's sheet, its Recover pane and a past conversation each have one", () => {
    const sheet = { page: "workspace", workspaceId: "w1", ideaId: "i1" } as const;
    const recover = { ...sheet, pane: "recover" } as const;
    const conversation = {
      page: "conversation",
      workspaceId: "w1",
      ideaId: "i1",
      conversationId: "c1",
    } as const;
    expect(routePath(sheet)).toBe("/w/w1/i/i1");
    expect(routePath(recover)).toBe("/w/w1/i/i1/recover");
    expect(routePath(conversation)).toBe("/w/w1/i/i1/recover/c1");
    expect(parseRoute("/w/w1/i/i1")).toEqual(sheet);
    expect(parseRoute("/w/w1/i/i1/recover")).toEqual(recover);
    expect(parseRoute("/w/w1/i/i1/recover/c1")).toEqual(conversation);
  });

  test("the board alone keeps its address, and a partial one is the board", () => {
    expect(parseRoute("/w/w1")).toEqual({ page: "workspace", workspaceId: "w1" });
    expect(routePath({ page: "workspace", workspaceId: "w1" })).toBe("/w/w1");
    expect(parseRoute("/w/w1/i")).toEqual({ page: "workspace", workspaceId: "w1" });
    expect(parseRoute("/w/w1/i/i1/elsewhere")).toEqual({
      page: "workspace",
      workspaceId: "w1",
      ideaId: "i1",
    });
  });
});

describe("which page a place is, and which way a step goes (ticket 189)", () => {
  const board = { page: "workspace", workspaceId: "w1" } as const;

  test("a sheet or pane over a page is still that page", () => {
    expect(pageOf({ ...board, ideaId: "i1" })).toBe(pageOf(board));
    expect(pageOf({ ...board, ideaId: "i1", pane: "recover" })).toBe(pageOf(board));
    expect(pageOf({ page: "settings", stageId: "s1" })).toBe(
      pageOf({ page: "settings" }),
    );
  });

  test("another place, another Workspace or another Session is another page", () => {
    const pages = [
      { page: "home" },
      { page: "settings" },
      { page: "design" },
      board,
      { page: "workspace", workspaceId: "w2" },
      { page: "conversation", workspaceId: "w1", ideaId: "i1", conversationId: "c1" },
      { page: "terminal", sessionId: "s1" },
      { page: "terminal", sessionId: "s2" },
    ] as const;
    expect(new Set(pages.map(pageOf)).size).toBe(pages.length);
  });

  test("going down into a place is forward, going up to where it belongs is back", () => {
    const terminal = { page: "terminal", sessionId: "s1" } as const;
    expect(stepBetween({ page: "home" }, board)).toBe("forward");
    expect(stepBetween(board, terminal)).toBe("forward");
    expect(stepBetween({ page: "settings" }, { page: "design" })).toBe("forward");
    expect(stepBetween(terminal, board)).toBe("back");
    expect(stepBetween(board, { page: "home" })).toBe("back");
    expect(stepBetween({ page: "design" }, { page: "settings" })).toBe("back");
    expect(
      stepBetween(
        { page: "conversation", workspaceId: "w1", ideaId: "i1", conversationId: "c1" },
        { ...board, ideaId: "i1", pane: "recover" },
      ),
    ).toBe("back");
  });

  test("a step across, as from one Session to another, is forward", () => {
    expect(
      stepBetween(
        { page: "terminal", sessionId: "s1" },
        { page: "terminal", sessionId: "s2" },
      ),
    ).toBe("forward");
    expect(stepBetween({ page: "settings" }, board)).toBe("forward");
  });
});

describe("a Session's parent place, where its Up goes (ticket 400)", () => {
  test("an Idea's Session goes up to its Idea's sheet over its board", () => {
    expect(sessionParent({ workspaceId: "w1", ideaId: "i1" })).toEqual({
      page: "workspace",
      workspaceId: "w1",
      ideaId: "i1",
    });
  });

  test("a Workspace Session goes up to its board, and one with neither to Home", () => {
    expect(sessionParent({ workspaceId: "w1" })).toEqual({
      page: "workspace",
      workspaceId: "w1",
    });
    expect(sessionParent({})).toEqual({ page: "home" });
  });
});

describe("a Session's view and a board's Flow tab in the address (ticket 401)", () => {
  test("a Session's view is its address's ?view=, and any other value is no view", () => {
    expect(parseRoute("/s/s1?view=chat")).toEqual({
      page: "terminal",
      sessionId: "s1",
      view: "chat",
    });
    expect(parseRoute("/s/s1?view=tui")).toEqual({
      page: "terminal",
      sessionId: "s1",
      view: "tui",
    });
    // An address from before the views were Chat and TUI opens the same view (ticket 814).
    expect(parseRoute("/s/s1?view=reading")).toEqual({
      page: "terminal",
      sessionId: "s1",
      view: "chat",
    });
    expect(parseRoute("/s/s1?view=terminal")).toEqual({
      page: "terminal",
      sessionId: "s1",
      view: "tui",
    });
    expect(parseRoute("/s/s1?view=sideways")).toEqual({
      page: "terminal",
      sessionId: "s1",
    });
    expect(routePath({ page: "terminal", sessionId: "s1", view: "chat" })).toBe(
      "/s/s1?view=chat",
    );
  });

  test("a board's Flow tab is its address's ?flow=, kept under a sheet and its Recover pane", () => {
    const board = { page: "workspace", workspaceId: "w1", flow: "f1" } as const;
    expect(parseRoute("/w/w1?flow=f1")).toEqual(board);
    expect(routePath(board)).toBe("/w/w1?flow=f1");
    expect(parseRoute("/w/w1/i/i1?flow=f1")).toEqual({ ...board, ideaId: "i1" });
    expect(routePath({ ...board, ideaId: "i1" })).toBe("/w/w1/i/i1?flow=f1");
    expect(parseRoute("/w/w1/i/i1/recover?flow=f1")).toEqual({
      ...board,
      ideaId: "i1",
      pane: "recover",
    });
    expect(routePath({ ...board, ideaId: "i1", pane: "recover" })).toBe(
      "/w/w1/i/i1/recover?flow=f1",
    );
  });

  test("an address with neither is the place alone, as before", () => {
    expect(parseRoute("/w/w1?flow=")).toEqual({ page: "workspace", workspaceId: "w1" });
    expect(routePath({ page: "terminal", sessionId: "s1" })).toBe("/s/s1");
  });

  test("a view or a Flow tab is the same page as the place without it", () => {
    expect(pageOf({ page: "terminal", sessionId: "s1", view: "reading" })).toBe(
      pageOf({ page: "terminal", sessionId: "s1" }),
    );
    expect(pageOf({ page: "workspace", workspaceId: "w1", flow: "f1" })).toBe(
      pageOf({ page: "workspace", workspaceId: "w1" }),
    );
  });
});

describe("Workspace settings' address (ticket 402)", () => {
  test("Workspace settings is a sheet over its board at /w/:id/settings, keeping the Flow tab", () => {
    const settings = { page: "workspace", workspaceId: "w1", settings: true } as const;
    expect(parseRoute("/w/w1/settings")).toEqual(settings);
    expect(routePath(settings)).toBe("/w/w1/settings");
    expect(parseRoute("/w/w1/settings?flow=f1")).toEqual({ ...settings, flow: "f1" });
    expect(routePath({ ...settings, flow: "f1" })).toBe("/w/w1/settings?flow=f1");
    expect(pageOf(settings)).toBe(pageOf({ page: "workspace", workspaceId: "w1" }));
  });
});
