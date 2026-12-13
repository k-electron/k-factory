// @vitest-environment jsdom
/// <reference lib="dom" />
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Ticket 432 (Storyboard 20, #369's grill questions 3 and 6): the capture Dialog opens on the
 * Workspace this Device last added an Idea to, else the first Workspace card on Home; and words
 * typed in it go with the Workspace Select, never lost. Each test loads the modules afresh, as a
 * reload does.
 */

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

const load = () => import("../web/src/capture.ts");
const workspaces = [{ id: "alpha" }, { id: "beta" }, { id: "gamma" }];

describe("the likely Workspace", () => {
  it("is the first Workspace card before this Device has added an Idea", async () => {
    const { likelyWorkspace } = await load();
    expect(likelyWorkspace(workspaces)).toBe("alpha");
  });

  it("is the one this Device last added an Idea to, through a reload", async () => {
    (await load()).rememberAdded("beta");
    vi.resetModules();
    expect((await load()).likelyWorkspace(workspaces)).toBe("beta");
  });

  it("falls back to the first card once the one last added to has gone", async () => {
    const { likelyWorkspace, rememberAdded } = await load();
    rememberAdded("delta");
    expect(likelyWorkspace(workspaces)).toBe("alpha");
  });

  it("is none with no Workspace", async () => {
    const { likelyWorkspace } = await load();
    expect(likelyWorkspace([])).toBeUndefined();
  });
});

describe("words typed in the capture", () => {
  it("go with the Select to the picked Workspace's draft", async () => {
    const { carryDraft } = await load();
    const drafts = await import("../web/src/ideaDraft.ts");
    drafts.setIdeaDraft("alpha", "Stream the export");
    carryDraft("alpha", "beta");
    expect(drafts.ideaDraft("beta")).toBe("Stream the export");
    expect(drafts.ideaDraft("alpha")).toBe("");
  });

  it("join the picked Workspace's own draft after it, so neither is lost", async () => {
    const { carryDraft } = await load();
    const drafts = await import("../web/src/ideaDraft.ts");
    drafts.setIdeaDraft("alpha", "the export");
    drafts.setIdeaDraft("beta", "Stream");
    carryDraft("alpha", "beta");
    expect(drafts.ideaDraft("beta")).toBe("Stream the export");
  });

  it("leave the picked Workspace's draft as it was when none were typed", async () => {
    const { carryDraft } = await load();
    const drafts = await import("../web/src/ideaDraft.ts");
    drafts.setIdeaDraft("beta", "Price alerts");
    carryDraft("alpha", "beta");
    expect(drafts.ideaDraft("beta")).toBe("Price alerts");
  });
});
