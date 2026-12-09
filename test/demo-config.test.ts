import { describe, expect, it } from "vitest";
import config from "../demos/playwright.config.ts";

describe("demo recording", () => {
  it("records each video at the phone's viewport size, so the app fills the frame", () => {
    const projects = config.projects ?? [];
    expect(projects.length).toBeGreaterThan(0);
    for (const project of projects) {
      const { viewport, video } = project.use ?? {};
      expect(typeof video === "object" && video.size).toEqual(viewport);
    }
  });
});
