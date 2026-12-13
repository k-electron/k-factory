/** Where the app is: the URL is the one record, so the back button and reloads just work. */
import { type MouseEvent, useSyncExternalStore } from "react";
import { changePage, type Step } from "./pageTransition.ts";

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

/**
 * Which page a place is (ticket 189): a sheet or pane over a page, as an Idea's or a Stage's, is
 * that page, so opening one is no page change.
 */
export function pageOf(route: Route): string {
  switch (route.page) {
    case "workspace":
      return `workspace/${route.workspaceId}`;
    case "conversation":
      return `conversation/${route.ideaId}/${route.conversationId}`;
    case "terminal":
      return `terminal/${route.sessionId}`;
    default:
      return route.page;
  }
}

/** How far down each page sits under Home, which its TopBar's Up climbs. */
const LEVEL: Record<Route["page"], number> = {
  home: 0,
  settings: 1,
  workspace: 1,
  design: 2,
  conversation: 2,
  terminal: 2,
};

/**
 * The way the app's own step from `from` to `to` goes: back when it climbs towards Home, as Up
 * does even where it adds a history entry, otherwise forward (ticket 189).
 */
export function stepBetween(from: Route, to: Route): Step {
  return LEVEL[to.page] < LEVEL[from.page] ? "back" : "forward";
}

/** The place in this tab's history an entry holds, which says which way the phone's Back went. */
function entryIndex(state: unknown): number | undefined {
  if (typeof state !== "object" || state === null || !("at" in state)) return undefined;
  return typeof state.at === "number" ? state.at : undefined;
}

/** The current entry's place in history; the entry the app loaded on is marked with it. */
let at = 0;

/**
 * The place the page shows now, and what to tell when it changes. It can trail the address for
 * a frame while a page change captures the old page.
 */
let current: Route = { page: "home" };
/** The place the address says, which the page shows once its change has run. */
let addressed: Route = current;
const listeners = new Set<() => void>();

/** The app's own step while its popstate is told, with the Idea whose name it carries. */
let appStep: { step: Step; idea?: string } | undefined;

/** Starts following the address, once, in a browser. */
if (typeof window !== "undefined") {
  current = parseRoute(window.location.pathname);
  addressed = current;
  const loaded = entryIndex(window.history.state);
  if (loaded === undefined)
    window.history.replaceState({ ...window.history.state, at }, "");
  else at = loaded;
  window.addEventListener("popstate", onPopState);
}

function onPopState(event: PopStateEvent): void {
  const from = addressed;
  addressed = parseRoute(window.location.pathname);
  const mine = appStep;
  appStep = undefined;
  let step: Step;
  if (mine) step = mine.step;
  else {
    const went = entryIndex(window.history.state) ?? at - 1;
    step = went > at ? "forward" : "back";
    at = went;
  }
  // Whatever the address says when it runs, so a change that runs late never undoes a newer one.
  const apply = () => {
    current = addressed;
    for (const listener of listeners) listener();
  };
  // A sheet or a pane over the same page moves by itself; a swipe back the browser animated
  // has already shown the page coming (design language 1.6, rule 5).
  if (pageOf(addressed) === pageOf(from) || event.hasUAVisualTransition) apply();
  else changePage(apply, step, mine?.idea);
}

/** Tells the app it has gone to `route`, by the popstate that other listeners hear too. */
function arrive(route: Route, idea?: string): void {
  appStep = { step: stepBetween(addressed, route), idea };
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/**
 * Goes to `route`; `state` stays with its history entry, through a reload of it. With `idea`,
 * that Idea's name on this page becomes the next page's title as it opens (ticket 189).
 */
export function navigate(route: Route, state: object | null = null, idea?: string): void {
  const openedFrom = window.location.pathname;
  at += 1;
  window.history.pushState({ ...state, at, openedFrom }, "", routePath(route));
  arrive(route, idea);
}

/** The address the current history entry was opened from, where the app added it (ticket 400). */
function openedFromHere(): string | undefined {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null || !("openedFrom" in state)) return;
  return typeof state.openedFrom === "string" ? state.openedFrom : undefined;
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
  // The entry before it is unchanged, so what it was opened from still holds.
  window.history.replaceState({ at, openedFrom: openedFromHere() }, "", routePath(route));
  arrive(route);
}

/**
 * Goes up to `parent` without growing history (design language 3.1): by Back where the current
 * entry was opened from `parent`, so Up and the phone's Back agree; otherwise by putting `parent`
 * in the current entry's place, so Back from there goes where this place was opened from.
 */
export function upTo(parent: Route): void {
  if (openedFromHere() === routePath(parent)) window.history.back();
  else replaceRoute(parent);
}

/**
 * A Session's parent place, where its page's Up goes (ticket 400, Storyboard 2): its Idea's sheet
 * over its board; a Workspace Session's board (ADR 0031); Home where neither is left.
 */
export function sessionParent({
  workspaceId,
  ideaId,
}: {
  workspaceId?: string;
  ideaId?: string;
}): Route {
  if (!workspaceId) return { page: "home" };
  return ideaId
    ? { page: "workspace", workspaceId, ideaId }
    : { page: "workspace", workspaceId };
}

/** Keeps `state` with the current history entry, in place of what it held, keeping its place. */
export function replaceEntryState(state: object): void {
  window.history.replaceState({ ...state, at }, "", window.location.href);
}

/**
 * Closes a sheet that has an address, back to `parent`, leaving nothing behind in history: by
 * Back where the sheet was opened from `parent` (its entry marked `{from}`), so its own Close and
 * the phone's Back agree; otherwise as Up goes to `parent` (design language 3.1).
 */
export function closeTo(parent: Route, from: string): void {
  if (window.history.state?.from === from) window.history.back();
  else upTo(parent);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current);
}
