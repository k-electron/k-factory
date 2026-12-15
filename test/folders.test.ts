import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { FolderListing } from "../src/shared/api.ts";
import { type Harness, startHarness } from "./harness.ts";

/**
 * Ticket 7: the Owner picks a new Workspace's folder by browsing the Host's folders, and the
 * browser lists only folders under the root the server allows, Home on the Host (ADR 0042). The
 * harness's own folder stands in for Home.
 */
let h: Harness;
let outside: string;
beforeEach(async () => {
  h = await startHarness();
  outside = mkdtempSync(join(tmpdir(), "kf-outside-"));
  mkdirSync(join(outside, "secrets"));
});
afterEach(async () => {
  await h.close();
  rmSync(outside, { recursive: true, force: true });
});

const list = (path?: string) =>
  h.api<FolderListing & { error?: string }>(
    "GET",
    path === undefined ? "/api/folders" : `/api/folders?path=${encodeURIComponent(path)}`,
  );

const names = (listing: FolderListing) => listing.folders.map((folder) => folder.name);

describe("browsing the Host's folders", () => {
  test("with no Workspace yet it opens at Home, listing its folders but not its files or hidden ones", async () => {
    mkdirSync(join(h.root, "Zeta"));
    mkdirSync(join(h.root, ".hidden"));
    writeFileSync(join(h.root, "notes.txt"), "");

    const { status, body } = await list();

    expect(status).toBe(200);
    expect(body.path).toBe(h.root);
    expect(body.root).toBe(h.root);
    expect(body.parent).toBeUndefined();
    expect(names(body)).toContain("projects");
    expect(names(body)).toContain("Zeta");
    expect(names(body)).not.toContain(".hidden");
    expect(names(body)).not.toContain("notes.txt");
    // Sorted as a person reads them, whatever the case.
    expect(names(body)).toEqual(
      [...names(body)].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })),
    );
    expect(body.folders.find((folder) => folder.name === "projects")?.path).toBe(
      join(h.root, "projects"),
    );
  });

  test("it opens beside the newest Workspace, in the folder that holds it", async () => {
    mkdirSync(join(h.root, "work", "beta"), { recursive: true });
    await h.api("POST", "/api/workspaces", { folder: h.project });
    await h.api("POST", "/api/workspaces", { folder: join(h.root, "work", "beta") });

    const { body } = await list();

    expect(body.path).toBe(join(h.root, "work"));
    expect(names(body)).toEqual(["beta"]);
  });

  test("a folder under Home lists its own folders, with the one above it", async () => {
    const { status, body } = await list(join(h.root, "projects"));

    expect(status).toBe(200);
    expect(body.path).toBe(join(h.root, "projects"));
    expect(body.parent).toBe(h.root);
    expect(body.folders).toEqual([{ name: "alpha", path: h.project, repo: false }]);
  });

  test("each folder says whether it is a git repo, as does the folder listed (ticket 261)", async () => {
    mkdirSync(join(h.root, "projects", "beta"));
    mkdirSync(join(h.project, ".git"));
    // A worktree's .git is a file that points at its repo; it is a repo all the same.
    writeFileSync(join(h.root, "projects", "beta", ".git"), "gitdir: elsewhere\n");
    mkdirSync(join(h.root, "projects", "plain"));

    const { body } = await list(join(h.root, "projects"));
    expect(body.repo).toBe(false);
    expect(body.folders.map(({ name, repo }) => [name, repo])).toEqual([
      ["alpha", true],
      ["beta", true],
      ["plain", false],
    ]);
    expect((await list(h.project)).body.repo).toBe(true);
  });

  test("nothing outside Home is listed, however the path gets there", async () => {
    for (const path of [
      "/",
      outside,
      join(h.root, ".."),
      `${h.root}/projects/../..`,
      "projects",
      `${h.root}-sibling`,
    ]) {
      const { status, body } = await list(path);
      expect({ path, status }).toEqual({ path, status: 400 });
      expect(body.folders).toBeUndefined();
    }
  });

  test("a link under Home to a folder outside it is neither listed nor followed", async () => {
    symlinkSync(outside, join(h.root, "escape"));

    const { body } = await list();
    expect(names(body)).not.toContain("escape");

    const followed = await list(join(h.root, "escape"));
    expect(followed.status).toBe(400);
    expect(followed.body.folders).toBeUndefined();
    const deeper = await list(join(h.root, "escape", "secrets"));
    expect(deeper.status).toBe(400);
  });

  test("a link to a folder under Home is listed at the folder it leads to", async () => {
    symlinkSync(h.project, join(h.root, "shortcut"));

    const { body } = await list();

    expect(body.folders).toContainEqual({
      name: "shortcut",
      path: h.project,
      repo: false,
    });
  });

  test("a folder that isn't there says so", async () => {
    const { status, body } = await list(join(h.root, "gone"));

    expect(status).toBe(404);
    expect(body.error).toBe("That folder isn't on the Host");
  });
});
