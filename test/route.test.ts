import { describe, expect, test } from "vitest";
import { parseRoute, routePath } from "../web/src/route.ts";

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
