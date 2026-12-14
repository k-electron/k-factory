/** Where the app is: the URL is the one record, so the back button and reloads just work. */
import { type MouseEvent, useSyncExternalStore } from "react";
import { changePage, type Step } from "./pageTransition.ts";

/** The two views of a Session (ticket 141). */
export type SessionView = "reading" | "terminal";

export const isSessionView = (value: unknown): value is SessionView =>
  value === "reading" || value === "terminal";

/** Settings' two tabs (ticket 359): the Pipeline's Stages and Flows, and k-factory's own. */
export type SettingsTab = "pipeline" | "k-factory";

export const isSettingsTab = (value: unknown): value is SettingsTab =>
  value === "pipeline" || value === "k-factory";

/**
 * A place, with what its address keeps of the page beside where it is (ticket 401): a board's
 * Flow tab, kept under a sheet or pane over it, and a Session's view.
 */
export type Route =
  | { page: "home" }
  /**
   * Settings on its `tab` (ticket 359), with one Stage's editor open over its Pipeline tab where
   * `stageId` is given (ticket 181).
   */
  | { page: "settings"; stageId?: string; tab?: SettingsTab }
  /** Settings → Design: the design language as the app renders it (ticket 201). */
  | { page: "design" }
  /**
   * A Workspace's board, with an Idea's sheet open over it where `ideaId` is given, showing its
   * Recover pane where `pane` is (ticket 267), or its Workspace settings where `settings` is
   * (ticket 402).
   */
  | {
      page: "workspace";
      workspaceId: string;
      ideaId?: string;
      pane?: "recover";
      settings?: true;
      flow?: string;
    }
  /** A past conversation of an Idea, read from Recover (ticket 267). */
  | { page: "conversation"; workspaceId: string; ideaId: string; conversationId: string }
  | { page: "terminal"; sessionId: string; view?: SessionView };

/** The place an address names: its path, then the query that keeps a view or a Flow tab. */
export function parseRoute(address: string): Route {
  const [pathname = "", query] = address.split("?");
  const params = new URLSearchParams(query);
  const [, kind, id, detail, ideaId, pane, conversationId] = pathname.split("/");
  if (kind === "w" && id) {
    const flow = params.get("flow");
    const board = {
      page: "workspace",
      workspaceId: id,
      ...(flow ? { flow } : {}),
    } as const;
    if (detail === "settings") return { ...board, settings: true };
    if (detail !== "i" || !ideaId) return board;
    if (pane !== "recover") return { ...board, ideaId };
    if (!conversationId) return { ...board, ideaId, pane };
    return { page: "conversation", workspaceId: id, ideaId, conversationId };
  }
  if (kind === "s" && id) {
    const view = params.get("view");
    return isSessionView(view)
      ? { page: "terminal", sessionId: id, view }
      : { page: "terminal", sessionId: id };
  }
  if (kind === "settings") {
    if (id === "design") return { page: "design" };
    if (id === "stages" && detail) return { page: "settings", stageId: detail };
    const tab = params.get("tab");
    return isSettingsTab(tab) ? { page: "settings", tab } : { page: "settings" };
  }
  return { page: "home" };
}

export function routePath(route: Route): string {
  switch (route.page) {
    case "home":
      return "/";
    case "settings":
      if (route.stageId) return `/settings/stages/${route.stageId}`;
      return route.tab ? `/settings?tab=${route.tab}` : "/settings";
    case "design":
      return "/settings/design";
    case "workspace": {
      const flow = route.flow ? `?flow=${encodeURIComponent(route.flow)}` : "";
      const board = `/w/${route.workspaceId}`;
      if (route.settings) return `${board}/settings${flow}`;
      if (!route.ideaId) return `${board}${flow}`;
      return `${board}/i/${route.ideaId}${route.pane ? `/${route.pane}` : ""}${flow}`;
    }
    case "conversation":
      return `/w/${route.workspaceId}/i/${route.ideaId}/recover/${route.conversationId}`;
    case "terminal":
      return `/s/${route.sessionId}${route.view ? `?view=${route.view}` : ""}`;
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

/** The address the page is at: its path and the query that keeps a view or a Flow tab. */
const here = (): string => window.location.pathname + window.location.search;

/** An address's path: the place, whatever view or Flow tab it shows. */
const placeOf = (address: string): string => address.split("?")[0] ?? address;

/**
 * What takes the place once the Back out of its own steps lands, as Up's parent out of a
 * Session's view switches (ticket 401), or the Session Carry on opens (ticket 405).
 */
let placeAfterBack: { route: Route; state: object | null; idea?: string } | undefined;

/**
 * The place, by its path, whose entries Home is taking while the walk back past them runs
 * (ticket 436): each Back that lands in it goes on back unseen.
 */
let leavingGone: string | undefined;

/** Whether `address` is the place at path `place` or a place under it, as a sheet over it. */
const isUnder = (address: string, place: string): boolean =>
  placeOf(address) === place || placeOf(address).startsWith(`${place}/`);

/** What runs once the Back out of a step with no address has landed (ticket 435). */
let afterStepBack: (() => void) | undefined;

/** Starts following the address, once, in a browser. */
if (typeof window !== "undefined") {
  current = parseRoute(here());
  addressed = current;
  const loaded = entryIndex(window.history.state);
  if (loaded === undefined)
    window.history.replaceState({ ...window.history.state, at }, "");
  else at = loaded;
  window.addEventListener("popstate", onPopState);
}

function onPopState(event: PopStateEvent): void {
  if (leavingGone !== undefined && passGone(leavingGone)) return;
  const from = addressed;
  const taking = placeAfterBack;
  placeAfterBack = undefined;
  const then = afterStepBack;
  afterStepBack = undefined;
  if (taking) {
    at = entryIndex(window.history.state) ?? at;
    window.history.replaceState(
      { ...taking.state, at, openedFrom: openedFromHere() },
      "",
      routePath(taking.route),
    );
    // The step it shows is the one to where it lands, not the Back on the way.
    appStep = { step: stepBetween(from, taking.route), idea: taking.idea };
  }
  addressed = parseRoute(here());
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
  then?.();
}

/**
 * One Back of the walk past a gone place's entries (ticket 436): true where it has gone on back,
 * or put Home past them, so this popstate shows nothing; false where Home now shows, by the Back
 * that reached it or in the place of the first entry the app holds.
 */
function passGone(place: string): boolean {
  at = entryIndex(window.history.state) ?? at - 1;
  if (isUnder(here(), place) && at > 0) {
    window.history.back();
    return true;
  }
  leavingGone = undefined;
  if (isUnder(here(), place)) window.history.replaceState({ at }, "", "/");
  else if (placeOf(here()) !== "/") {
    navigate({ page: "home" });
    return true;
  }
  return false;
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
  const address = routePath(route);
  // A step within one place, as a switch of view or Flow tab, keeps what the place was opened
  // from and counts itself, so Up can go back past the place's own steps (ticket 401).
  const within = placeOf(address) === placeOf(here()) ? stepsWithinHere() + 1 : 0;
  const opened = within
    ? { openedFrom: openedFromHere(), within }
    : { openedFrom: here() };
  at += 1;
  window.history.pushState({ ...state, at, ...opened }, "", address);
  arrive(route, idea);
}

/**
 * Goes to a view or a tab of the place as a step of its own (ticket 401), unless the address is
 * there already, as when one tap reaches a tab both by its press and by its focus.
 */
export function stepWithin(route: Route): void {
  if (routePath(route) !== here()) navigate(route);
}

/** The current history entry's state, or nothing where the app didn't add it. */
function entryState(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null
    ? (state as Record<string, unknown>)
    : {};
}

/** The address the current history entry was opened from, where the app added it (ticket 400). */
function openedFromHere(): string | undefined {
  const { openedFrom } = entryState();
  return typeof openedFrom === "string" ? openedFrom : undefined;
}

/** How many of its place's own steps, as switches of view, came before the current entry. */
function stepsWithinHere(): number {
  const { within } = entryState();
  return typeof within === "number" ? within : 0;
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

/**
 * Goes to `route` in place of the current history entry, so Back skips where the app was;
 * `state` and `idea` as `navigate` takes them.
 */
export function replaceRoute(
  route: Route,
  state: object | null = null,
  idea?: string,
): void {
  // The entry before it is unchanged, so what it was opened from still holds.
  window.history.replaceState(
    { ...state, at, openedFrom: openedFromHere() },
    "",
    routePath(route),
  );
  arrive(route, idea);
}

/**
 * Goes to `route` in place of the whole current place, its own steps (as view switches)
 * included, so Back from it goes where the place was opened from (tickets 401 and 405).
 */
export function replacePlace(
  route: Route,
  state: object | null = null,
  idea?: string,
): void {
  const within = stepsWithinHere();
  if (within === 0) replaceRoute(route, state, idea);
  else {
    placeAfterBack = { route, state, idea };
    window.history.go(-within);
  }
}

/**
 * Goes up to `parent` without growing history (design language 3.1): by Back, past the place's
 * own steps, where it was opened from `parent`, so Up and the phone's Back agree; otherwise by
 * putting `parent` in the place's first entry, so Back from there goes where it was opened from.
 */
export function upTo(parent: Route): void {
  const within = stepsWithinHere();
  const openedFrom = openedFromHere();
  if (openedFrom !== undefined && placeOf(openedFrom) === placeOf(routePath(parent)))
    window.history.go(-(within + 1));
  // Back out of the place's own steps first, so Back from the parent never lands in it.
  else replacePlace(parent);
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

/**
 * A step with no address of its own, as a Dialog over a page (ticket 402, Storyboard 14) or an
 * AlertDialog over a sheet (ticket 435): `show` adds a history entry at the same address marked
 * `step`, so the phone's Back undoes it; `close` goes back from it, so its own control leaves
 * nothing behind; and `leave` goes back past it before `then` runs, so the step's own action
 * lands with no closed Dialog left in history (design language 3.1).
 */
export function useStepHere(step: string): {
  shown: boolean;
  show: () => void;
  close: () => void;
  leave: (then?: () => void) => void;
} {
  const shown = useSyncExternalStore(subscribe, () => entryState().step === step);
  const atStep = () => entryState().step === step;
  return {
    shown,
    show: () => navigate(parseRoute(here()), { step }),
    close: () => {
      if (atStep()) window.history.back();
    },
    leave: (then) => {
      if (!atStep()) then?.();
      else {
        afterStepBack = then;
        window.history.back();
      }
    },
  };
}

/**
 * Lands Home in the place of every entry of a place that has gone, by its path, as a deleted
 * Workspace's `/w/:id` (design language 3.1, ticket 436): back past them where the entry before
 * them is Home, as Up goes back; Home pushed past the first entry outside them otherwise, so the
 * entries forward of it go; and in the place of the first entry the app holds where they reach
 * back that far. Back from Home then never reaches what is gone. Once only, while it runs.
 */
export function homeInPlaceOf(place: string): void {
  if (leavingGone !== undefined || !isUnder(here(), place)) return;
  if (at === 0) {
    replaceRoute({ page: "home" });
    return;
  }
  leavingGone = place;
  window.history.back();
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
