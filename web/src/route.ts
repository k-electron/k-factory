/** Where the app is: the URL is the one record, so the back button and reloads just work. */
import { useEffect, useState } from "react";

export type Route =
  | { page: "home" }
  | { page: "settings" }
  /** Settings → Design: the design language as the app renders it (ticket 201). */
  | { page: "design" }
  | { page: "workspace"; workspaceId: string }
  | { page: "terminal"; sessionId: string };

export function parseRoute(pathname: string): Route {
  const [, kind, id] = pathname.split("/");
  if (kind === "w" && id) return { page: "workspace", workspaceId: id };
  if (kind === "s" && id) return { page: "terminal", sessionId: id };
  if (kind === "settings")
    return id === "design" ? { page: "design" } : { page: "settings" };
  return { page: "home" };
}

export function routePath(route: Route): string {
  switch (route.page) {
    case "home":
      return "/";
    case "settings":
      return "/settings";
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

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return route;
}
