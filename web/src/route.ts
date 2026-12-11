/** Where the app is: the URL is the one record, so the back button and reloads just work. */
import { type MouseEvent, useEffect, useState } from "react";

export type Route =
  | { page: "home" }
  /** Settings, with one Stage's editor open over it where `stageId` is given (ticket 181). */
  | { page: "settings"; stageId?: string }
  /** Settings → Design: the design language as the app renders it (ticket 201). */
  | { page: "design" }
  /**
   * A Workspace's board, with an Idea's sheet open over it where `ideaId` is given, showing its
   * Recover pane where `pane` is (ticket 267).
   */
  | { page: "workspace"; workspaceId: string; ideaId?: string; pane?: "recover" }
  /** A past conversation of an Idea, read from Recover (ticket 267). */
  | { page: "conversation"; workspaceId: string; ideaId: string; conversationId: string }
  | { page: "terminal"; sessionId: string };

export function parseRoute(pathname: string): Route {
  const [, kind, id, detail, ideaId, pane, conversationId] = pathname.split("/");
  if (kind === "w" && id) {
    if (detail !== "i" || !ideaId) return { page: "workspace", workspaceId: id };
    if (pane !== "recover") return { page: "workspace", workspaceId: id, ideaId };
    if (!conversationId) return { page: "workspace", workspaceId: id, ideaId, pane };
    return { page: "conversation", workspaceId: id, ideaId, conversationId };
  }
  if (kind === "s" && id) return { page: "terminal", sessionId: id };
  if (kind === "settings") {
    if (id === "design") return { page: "design" };
    if (id === "stages" && detail) return { page: "settings", stageId: detail };
    return { page: "settings" };
  }
  return { page: "home" };
}

export function routePath(route: Route): string {
  switch (route.page) {
    case "home":
      return "/";
    case "settings":
      return route.stageId ? `/settings/stages/${route.stageId}` : "/settings";
    case "design":
      return "/settings/design";
    case "workspace": {
      const board = `/w/${route.workspaceId}`;
      if (!route.ideaId) return board;
      return `${board}/i/${route.ideaId}${route.pane ? `/${route.pane}` : ""}`;
    }
    case "conversation":
      return `/w/${route.workspaceId}/i/${route.ideaId}/recover/${route.conversationId}`;
    case "terminal":
      return `/s/${route.sessionId}`;
  }
}

/** Goes to `route`; `state` stays with its history entry, through a reload of it. */
export function navigate(route: Route, state: object | null = null): void {
  window.history.pushState(state, "", routePath(route));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/**
 * A link's click handler: a plain click goes to `route` in the app, with `state`; a modified one
 * opens the address elsewhere, as a link does.
 */
export function followLink(route: Route, state: object | null = null) {
  return (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(route, state);
  };
}

/** Goes to `route` in place of the current history entry, so Back skips where the app was. */
export function replaceRoute(route: Route): void {
  window.history.replaceState(null, "", routePath(route));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/**
 * Closes a sheet that has an address, back to `parent`, leaving nothing behind in history: by
 * Back where the sheet was opened from `parent` (its entry marked `{from}`), so its own Close and
 * the phone's Back agree; otherwise, as on a link opened afresh, by replacing its entry with
 * `parent` (design language 3.1).
 */
export function closeTo(parent: Route, from: string): void {
  if (window.history.state?.from === from) window.history.back();
  else replaceRoute(parent);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return route;
}
