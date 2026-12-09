import { describe, expect, it } from "vitest";
import config from "../demos/playwright.config.ts";

describe("demo recording", () => {
  it("records each video at the phone's viewport size, so the app fills the frame", () => {
    for (const project of config.projects ?? []) {
      const { viewport, video } = project.use ?? {};
      expect(typeof video === "object" && video.size).toEqual(viewport);
    }
  });
});
