/** Where the app is: the URL is the one record, so the back button and reloads just work. */
import { useEffect, useState } from "react";

export type Route =
  | { page: "home" }
  /** Settings, with one Stage's editor open over it where `stageId` is given (ticket 181). */
  | { page: "settings"; stageId?: string }
  /** Settings → Design: the design language as the app renders it (ticket 201). */
  | { page: "design" }
  | { page: "workspace"; workspaceId: string }
  | { page: "terminal"; sessionId: string };

export function parseRoute(pathname: string): Route {
  const [, kind, id, detail] = pathname.split("/");
  if (kind === "w" && id) return { page: "workspace", workspaceId: id };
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
    case "workspace":
      return `/w/${route.workspaceId}`;
    case "terminal":
      return `/s/${route.sessionId}`;
  }
}

/** Goes to `route`; `state` stays with its history entry, through a reload of it. */
export function navigate(route: Route, state: object | null = null): void {
  window.history.pushState(state, "", routePath(route));
  window.dispatchEvent(new PopStateEvent("popstate"));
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
