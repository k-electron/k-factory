import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  GripVertical,
  Plus,
  Star,
  StarOff,
  Trash2,
} from "lucide-react";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { useFailureAt } from "../action";
import { api, type Route, type Stage } from "../api";
import { swallowNextClick } from "../menuClick";
import { swapped } from "../order";
import {
  DONE,
  placeLabel,
  routeTargetOf,
  routeTargetValue,
  unnamedRouteLabel,
} from "../place";
import { Callout } from "./Callout";
import { HostButton, HostComboboxTrigger, useHostWait, WaitingAtLabel } from "./HostWait";
import { ReorderList } from "./ReorderList";
import { useSavedText } from "./SavedTextField";

/** What every part of a Stage's Routes field needs: the Stage, all Stages, and the card's saves. */
interface RoutesContext {
  stage: Stage;
  stages: Stage[];
  /** Runs each control's save, and gives its failure back at that control. */
  saves: ReturnType<typeof useFailureAt>;
}

/**
 * A Stage's Routes in Settings (#64): each one's name, its reason and where it goes, saved as
 * they change, its handle, which drags it to another place, and its More, which suggests it or
 * stops, moves it up or down or removes it (tickets 264, 897); and a row that adds one. A
 * refusal shows at the control used.
 */
export function RoutesField({ stage, stages, saves }: RoutesContext) {
  const order = stage.routes.map((route) => route.id);
  // A Route's name saves on its own; its row has no room, so the legend's row says it waits.
  const host = useHostWait();
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className="relative mb-0 w-full">
        Routes
        <WaitingAtLabel waits={host.waits} lineId={host.lineId} />
      </FieldLegend>
      <FieldDescription>
        The Moves an Idea here offers first. Every Stage can still be picked.
      </FieldDescription>
      {/* The editor glides these (ticket 192): a Route moved slides, one added or removed fades.
          Each is dragged by its handle to another place (ticket 264). */}
      <ReorderList
        items={stage.routes.map((route) => ({
          id: route.id,
          name: route.name || unnamedRouteLabel(stages, route.toStageId),
          route,
        }))}
        label={`${stage.name} Routes`}
        noun="Route"
        listGlide="routes"
        className="grid gap-3"
        glide={({ id }) => `route:${id}`}
        save={(next) => api.reorderRoutes(stage.id, next)}
        row={({ route }, handle) => {
          const index = order.indexOf(route.id);
          return (
            <RouteRow
              route={route}
              stage={stage}
              stages={stages}
              saves={saves}
              handle={handle}
              waitingLine={host.describedBy}
              upOrder={swapped(order, index, -1)}
              downOrder={swapped(order, index, 1)}
            />
          );
        }}
        lifted={({ name, route }) => (
          <div className="flex items-center gap-2 px-3 py-2.5 text-sm">
            <GripVertical className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate">{name}</span>
            <span className="shrink-0 text-muted-foreground">
              → {route.toStageId === null ? "Done" : placeLabel(stages, route.toStageId)}
            </span>
          </div>
        )}
      />
      <div data-glide="new-route">
        <NewRoute stage={stage} stages={stages} saves={saves} />
      </div>
    </FieldSet>
  );
}

/** A place a Route can go: a Stage's id, or DONE, and how it reads. */
interface Target {
  value: string;
  label: string;
}

/** Where a Route from `stage` can go: every other Stage, then Done. */
function targetsFrom(stage: Stage, stages: Stage[]): Target[] {
  return [
    ...stages
      .filter((other) => other.id !== stage.id)
      .map((other) => ({ value: other.id, label: other.name })),
    { value: DONE, label: "Done" },
  ];
}

/**
 * Where a Route goes, picked from a Combobox of the other Stages and Done (ticket 360, design
 * language 2.3: past about ten), filtered as the Owner types and opening on the current one.
 * `host` marks a pick that saves at once, so it waits for the Host; a failed save says why at
 * the trigger.
 */
function RouteTarget({
  targets,
  value,
  onPick,
  label,
  placeholder,
  host,
  error,
  className,
}: {
  targets: Target[];
  value: string | undefined;
  onPick: (value: string) => void;
  label: string;
  placeholder?: string;
  host?: boolean;
  error?: string;
  className?: string;
}) {
  const Trigger = host ? HostComboboxTrigger : ComboboxTrigger;
  return (
    <Combobox<Target>
      items={targets}
      value={targets.find((target) => target.value === value) ?? null}
      onValueChange={(target) => target && onPick(target.value)}
      itemToStringLabel={(target) => target.label}
      isItemEqualToValue={(item, picked) => item.value === picked.value}
    >
      <Callout error={error}>
        <Trigger aria-label={label} className={cn("w-full", className)}>
          <ComboboxValue>
            {(target: Target | null) =>
              target?.label ?? (
                <span className="text-muted-foreground">{placeholder}</span>
              )
            }
          </ComboboxValue>
        </Trigger>
      </Callout>
      <ComboboxContent aria-label={`${label}: the Stages and Done`}>
        <ComboboxInput placeholder="Filter" aria-label="Filter" />
        <ComboboxEmpty>No Stage matches</ComboboxEmpty>
        <ComboboxList>
          {(target: Target) => (
            <ComboboxItem
              key={target.value}
              value={target}
              className="py-2 pointer-coarse:min-h-11"
            >
              {target.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function RouteRow({
  route,
  stage,
  stages,
  saves,
  upOrder,
  downOrder,
  handle,
  waitingLine,
}: RoutesContext & {
  route: Route;
  /** The handle that drags it to another place (ticket 264). */
  handle: ReactNode;
  /** The id of the Routes row's line while its name's save waits for the Host. */
  waitingLine: string | undefined;
  /** The Stage's Route order with this one a place higher; undefined for the first. */
  upOrder: string[] | undefined;
  /** The Stage's Route order with this one a place lower; undefined for the last. */
  downOrder: string[] | undefined;
}) {
  const up = saves.at(`${route.id}-up`);
  const down = saves.at(`${route.id}-down`);
  const removing = saves.at(`${route.id}-remove`);
  const going = saves.at(`${route.id}-to`);
  const suggesting = saves.at(`${route.id}-suggest`);
  const { field: name, error } = useSavedText({
    at: { on: "route", id: route.id, field: "name" },
    saved: route.name,
  });
  // Why to take it, saved on its own as the name is (ADR 0072, ticket 897).
  const reason = useSavedText({
    at: { on: "route", id: route.id, field: "reason" },
    saved: route.reason,
  });
  const suggestedId = `route-suggested-${route.id}`;
  const { waits } = useHostWait();
  const fallback = unnamedRouteLabel(stages, route.toStageId);
  const label = route.name || fallback;
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-1 gap-y-2">
      {handle}
      <Callout error={error}>
        <Input
          {...name}
          aria-label="Route name"
          aria-describedby={waitingLine}
          placeholder={fallback}
          onKeyDown={blurOnEnter}
        />
      </Callout>
      <RouteMore
        label={label}
        suggested={route.suggested}
        failure={up.error ?? down.error ?? removing.error ?? suggesting.error}
        waits={waits}
        describedBy={waitingLine}
        suggest={() =>
          suggesting.attempt(api.updateRoute(route.id, { suggested: !route.suggested }))
        }
        moveUp={upOrder && (() => up.attempt(api.reorderRoutes(stage.id, upOrder)))}
        moveDown={
          downOrder && (() => down.attempt(api.reorderRoutes(stage.id, downOrder)))
        }
        remove={() => removing.attempt(api.deleteRoute(route.id))}
      />
      <Callout error={reason.error}>
        <Input
          {...reason.field}
          aria-label="Route reason"
          className="col-start-2"
          aria-describedby={
            [waitingLine, route.suggested ? suggestedId : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          placeholder="When to take it, in one line"
          onKeyDown={blurOnEnter}
        />
      </Callout>
      <RouteTarget
        host
        className="col-start-2"
        error={going.error}
        label="Goes to"
        targets={targetsFrom(stage, stages)}
        value={routeTargetValue(route.toStageId)}
        onPick={(value) =>
          going.attempt(api.updateRoute(route.id, { to: routeTargetOf(value) }))
        }
      />
      {route.suggested ? (
        // It fades in where the mark moves to, as a picker's line does (ADR 0072).
        <p
          id={suggestedId}
          className="col-start-2 animate-in fade-in-0 text-muted-foreground text-xs duration-(--motion-open-duration) ease-(--motion-open-easing)"
        >
          Suggested: an Idea here offers it first
        </p>
      ) : null}
    </div>
  );
}

/** A one-line field saves on Enter, as it does when left. */
const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") event.currentTarget.blur();
};

/**
 * A Route row's More (ticket 264, design language 2.1: actions on one thing): Suggest this Route,
 * or Stop suggesting on the suggested one, which saves at once and takes the mark off the Stage's
 * other (ticket 897); Move up, Move down and, under a separator in danger text, Remove Route,
 * which acts at once, since a Route is made again in one step (Storyboard 16). A move with nowhere to go is off. While the Host can't
 * be reached the three are off, described by the Routes' own line, and More still opens. A
 * failed action says why at More.
 */
function RouteMore({
  label,
  suggested,
  failure,
  waits,
  describedBy,
  suggest,
  moveUp,
  moveDown,
  remove,
}: {
  /** How the Route reads: its name, or where it goes. */
  label: string;
  /** Whether it is the one Route its Stage suggests. */
  suggested: boolean;
  failure: string | undefined;
  waits: boolean;
  /** The Routes' line while the Host can't be reached. */
  describedBy: string | undefined;
  /** Suggests it, or stops suggesting it. */
  suggest: () => void;
  /** None for the first Route. */
  moveUp: (() => void) | undefined;
  /** None for the last Route. */
  moveDown: (() => void) | undefined;
  remove: () => void;
}) {
  const row = "pointer-coarse:min-h-11";
  return (
    <DropdownMenu>
      <Callout error={failure}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`More for Route ${label}`}
            className="size-10 pointer-coarse:size-11"
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
      </Callout>
      <DropdownMenuContent align="end" onPointerDownOutside={swallowNextClick}>
        <DropdownMenuItem
          className={row}
          disabled={waits}
          aria-describedby={describedBy}
          onSelect={suggest}
        >
          {suggested ? <StarOff /> : <Star />}
          {suggested ? "Stop suggesting" : "Suggest this Route"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={row}
          disabled={waits || !moveUp}
          aria-describedby={describedBy}
          onSelect={moveUp}
        >
          <ArrowUp />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem
          className={row}
          disabled={waits || !moveDown}
          aria-describedby={describedBy}
          onSelect={moveDown}
        >
          <ArrowDown />
          Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className={row}
          disabled={waits}
          aria-describedby={describedBy}
          onSelect={remove}
        >
          <Trash2 className="text-status-danger" />
          Remove Route
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NewRoute({ stage, stages, saves }: RoutesContext) {
  const [to, setTo] = useState<string>();
  const [name, setName] = useState("");
  const adding = saves.at("new-route");
  const add = () => {
    if (to === undefined) return;
    adding.attempt(
      api.addRoute(stage.id, name.trim(), routeTargetOf(to)).then(() => {
        setTo(undefined);
        setName("");
      }),
    );
  };
  return (
    <Field>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <RouteTarget
          label="New Route goes to"
          placeholder="New Route to…"
          targets={targetsFrom(stage, stages)}
          value={to}
          onPick={setTo}
        />
        <Callout error={adding.error}>
          <HostButton variant="outline" disabled={to === undefined} onClick={add}>
            <Plus /> Add Route
          </HostButton>
        </Callout>
        <Input
          aria-label="New Route name"
          className="col-span-2"
          placeholder={
            to === undefined
              ? "Its name (optional)"
              : unnamedRouteLabel(stages, routeTargetOf(to))
          }
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
    </Field>
  );
}
