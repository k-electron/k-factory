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
