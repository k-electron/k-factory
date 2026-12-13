import { expect, test } from "vitest";
import type { AppState, SessionAttention } from "../src/shared/api.ts";
import { pageTitle } from "../web/src/pageTitle.ts";

/**
 * Ticket 453 (#172): the page title is `(n) Place · k-factory` (design language 3.1), the Place
 * what the place's own heading names (principle 16), n the Sessions Waiting or with a Bell
 * across every Workspace (principle 17).
 */

const session = (
  id: string,
  attention: SessionAttention | null,
  ideaId: string | null,
) => ({
  id,
  ideaId,
  workspaceId: ideaId === null ? "alpha" : null,
  attention,
});

const state = (attentions: (SessionAttention | null)[] = []): AppState =>
  ({
    workspaces: [{ id: "alpha", name: "alpha" }],
    stages: [{ id: "grill", name: "Grill" }],
    flows: [],
    ideas: [{ id: "share", workspaceId: "alpha", title: "Share sheet" }],
    sessions: [
      session("s1", null, "share"),
      session("ws", null, null),
      ...attentions.map((attention, index) => session(`a${index}`, attention, "share")),
    ],
    moves: [],
    sessionOpens: [],
    plan: { fiveHour: null, sevenDay: null },
  }) as unknown as AppState;

test("each place is named as its heading names it", () => {
  const s = state();
  expect(pageTitle({ page: "home" }, s)).toBe("Home · k-factory");
  expect(pageTitle({ page: "workspace", workspaceId: "alpha" }, s)).toBe(
    "alpha · k-factory",
  );
  expect(pageTitle({ page: "workspace", workspaceId: "alpha", ideaId: "share" }, s)).toBe(
    "Share sheet · k-factory",
  );
  expect(
    pageTitle(
      { page: "workspace", workspaceId: "alpha", ideaId: "share", pane: "recover" },
      s,
    ),
  ).toBe("Share sheet · k-factory");
  expect(pageTitle({ page: "workspace", workspaceId: "alpha", settings: true }, s)).toBe(
    "Workspace settings · k-factory",
  );
  expect(
    pageTitle(
      {
        page: "conversation",
        workspaceId: "alpha",
        ideaId: "share",
        conversationId: "c",
      },
      s,
    ),
  ).toBe("Share sheet · k-factory");
  expect(pageTitle({ page: "terminal", sessionId: "s1" }, s)).toBe(
    "Share sheet · k-factory",
  );
  expect(pageTitle({ page: "terminal", sessionId: "ws" }, s)).toBe(
    "Skills setup · k-factory",
  );
  expect(pageTitle({ page: "settings" }, s)).toBe("Settings · k-factory");
  expect(pageTitle({ page: "settings", stageId: "grill" }, s)).toBe("Grill · k-factory");
  expect(pageTitle({ page: "design" }, s)).toBe("Design · k-factory");
});

test("before the state arrives, a place named by its address keeps its name", () => {
  expect(pageTitle({ page: "settings" }, undefined)).toBe("Settings · k-factory");
  expect(pageTitle({ page: "home" }, undefined)).toBe("Home · k-factory");
  expect(pageTitle({ page: "workspace", workspaceId: "alpha" }, undefined)).toBe(
    "k-factory",
  );
});

test("the count of what needs the Owner leads, across every Workspace, and goes at 0", () => {
  expect(pageTitle({ page: "home" }, state(["waiting"]))).toBe("(1) Home · k-factory");
  expect(pageTitle({ page: "settings" }, state(["waiting", "bell", null]))).toBe(
    "(2) Settings · k-factory",
  );
  expect(pageTitle({ page: "home" }, state([null]))).toBe("Home · k-factory");
});
