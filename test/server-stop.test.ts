import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { Store } from "../src/server/store.ts";
import { eventually, type Harness, pause, startHarness } from "./harness.ts";

let h: Harness;

afterEach(async () => {
  vi.restoreAllMocks();
  await h.close();
});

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

  const releaseGh = h.holdGh();
  // Its connection is dropped by the stop, so its answer never arrives.
  const moving = h
    .api("POST", `/api/ideas/${idea.body.id}/moves`, { to: grill?.id })
    .catch(() => undefined);
  await eventually(() => expect(h.ghCalls()).toHaveLength(1));

  let stopped = false;
  const stopping = h.server.stop().then(() => {
    stopped = true;
  });
  await pause(300);
  expect(stopped).toBe(false);

  releaseGh();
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

test("stopping waits for an Issue still opening for an Idea just added", async () => {
  h = await startHarness();
  const ws = await h.api<{ id: string }>("POST", "/api/workspaces", {
    folder: h.project,
  });
  const releaseGh = h.holdGh();
  const idea = await h.api<{ id: string }>(
    "POST",
    `/api/workspaces/${ws.body.id}/ideas`,
    {
      title: "Dark mode",
    },
  );
  expect(idea.status).toBe(201);
  await eventually(() => expect(h.ghCalls()).not.toHaveLength(0));

  let stopped = false;
  const stopping = h.server.stop().then(() => {
    stopped = true;
  });
  await pause(300);
  expect(stopped).toBe(false);

  releaseGh();
  await stopping;
  const store = new Store(join(h.root, "data"));
  try {
    expect(store.idea(idea.body.id)).toMatchObject({ issue: "#41", issueError: "" });
  } finally {
    store.close();
  }
});
