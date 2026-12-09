import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { Store } from "../src/server/store.ts";
import { eventually, type Harness, startHarness } from "./harness.ts";

let h: Harness;

afterEach(async () => {
  vi.restoreAllMocks();
  await h.close();
});

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

test("stopping waits for a Move still waiting on gh, then closes the Store", async () => {
  h = await startHarness();
  const errors = vi.spyOn(console, "error");
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  const grill = (await h.state()).stages.find((s) => s.name === "Grill");

  writeFileSync(join(h.project, "gh-hold"), "");
  // Its connection is dropped by the stop, so its answer never arrives.
  const moving = h
    .api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id })
    .catch(() => undefined);
  await eventually(() => expect(h.ghCalls()).toHaveLength(1));

  let stopped = false;
  const stopping = h.stop().then(() => {
    stopped = true;
  });
  await pause(300);
  expect(stopped).toBe(false);

  rmSync(join(h.project, "gh-hold"));
  await stopping;
  await moving;
  expect(errors).not.toHaveBeenCalled();

  const store = new Store(join(h.root, "data"));
  try {
    expect(store.idea(idea.body.id)).toMatchObject({ issue: "#41", issueError: "" });
  } finally {
    store.close();
  }
});
