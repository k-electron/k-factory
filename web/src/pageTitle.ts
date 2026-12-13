/**
 * The page title (ticket 453, design language 3.1): `(n) Place · k-factory`, for another browser
 * tab, the history list and the phone's app switcher. The Place is what the place's own heading
 * names (principle 16); n counts the Sessions Waiting or with a Bell across every Workspace
 * (principle 17), and there is no prefix at 0.
 */
import type { AppState } from "../../src/shared/api.ts";
import { needsYouCount } from "./attention.ts";
import type { Route } from "./route.ts";

const APP = "k-factory";

/** Places named by their address alone, so named before the state arrives too. */
const NAMED: Partial<Record<Route["page"], string>> = {
  home: "Home",
  settings: "Settings",
  design: "Design",
};

function placeName(route: Route, state: AppState | undefined): string | undefined {
  const ideaTitle = (id: string | null | undefined) =>
    state?.ideas.find((idea) => idea.id === id)?.title;
  switch (route.page) {
    case "workspace":
      if (route.settings) return "Workspace settings";
      if (route.ideaId) return ideaTitle(route.ideaId);
      return state?.workspaces.find((each) => each.id === route.workspaceId)?.name;
    case "conversation":
      return ideaTitle(route.ideaId);
    case "terminal": {
      const session = state?.sessions.find((each) => each.id === route.sessionId);
      if (!session) return undefined;
      return session.ideaId === null ? "Skills setup" : ideaTitle(session.ideaId);
    }
    case "settings":
      if (route.stageId)
        return state?.stages.find((stage) => stage.id === route.stageId)?.name;
      return NAMED.settings;
    default:
      return NAMED[route.page];
  }
}

export function pageTitle(route: Route, state: AppState | undefined): string {
  const place = placeName(route, state);
  const count = state ? needsYouCount(state.sessions) : 0;
  return `${count > 0 ? `(${count}) ` : ""}${place ? `${place} · ` : ""}${APP}`;
}
