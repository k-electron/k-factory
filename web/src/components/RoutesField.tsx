import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useFailureAt } from "../action";
import { api, type Route, type Stage } from "../api";
import { swapped } from "../order";
import { DONE, routeTargetOf, routeTargetValue, unnamedRouteLabel } from "../place";
import { Callout } from "./Callout";

/** What every part of a Stage's Routes field needs: the Stage, all Stages, and the card's saves. */
interface RoutesContext {
  stage: Stage;
  stages: Stage[];
  /** Runs each control's save, and gives its refusal back at that control. */
  saves: ReturnType<typeof useFailureAt>;
}

/**
 * A Stage's Routes in Settings (#64): each one's name and where it goes, saved as it changes,
 * moved up or down, or removed; and a row that adds one. A refusal shows at the control used.
 */
export function RoutesField({ stage, stages, saves }: RoutesContext) {
  const order = stage.routes.map((route) => route.id);
  /** Moves the Route at `index` one place up (-1) or down (1), if it isn't at that end. */
  const mover = (index: number, by: -1 | 1) => {
    const next = swapped(order, index, by);
    const at = `${order[index]}-${by < 0 ? "up" : "down"}`;
    return next && (() => saves.attempt(at, api.reorderRoutes(stage.id, next)));
  };
  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label" className="mb-0">
        Routes
      </FieldLegend>
      <FieldDescription>
        The Moves an Idea here offers first. Every Stage can still be picked.
      </FieldDescription>
      <ol className="grid gap-3" aria-label={`${stage.name} Routes`}>
        {stage.routes.map((route, index) => (
          <li key={route.id}>
            <RouteRow
              route={route}
              stage={stage}
              stages={stages}
              saves={saves}
              moveUp={mover(index, -1)}
              moveDown={mover(index, 1)}
            />
          </li>
        ))}
      </ol>
      <NewRoute stage={stage} stages={stages} saves={saves} />
    </FieldSet>
  );
}

/** Where a Route from `stage` can go: every other Stage, then Done. */
function TargetItems({ stage, stages }: { stage: Stage; stages: Stage[] }) {
  return (
    <>
      {stages
        .filter((other) => other.id !== stage.id)
        .map((other) => (
          <SelectItem key={other.id} value={other.id}>
            {other.name}
          </SelectItem>
        ))}
      <SelectItem value={DONE}>Done</SelectItem>
    </>
  );
}

function RouteRow({
  route,
  stage,
  stages,
  saves,
  moveUp,
  moveDown,
}: RoutesContext & {
  route: Route;
  moveUp: (() => void) | undefined;
  moveDown: (() => void) | undefined;
}) {
  const [name, setName] = useState(route.name);
  useEffect(() => setName(route.name), [route.name]);
  const fallback = unnamedRouteLabel(stages, route.toStageId);
  const label = route.name || fallback;
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-2">
      <Callout error={saves.failureAt(`${route.id}-name`)}>
        <Input
          aria-label="Route name"
          placeholder={fallback}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() =>
            name.trim() !== route.name &&
            saves.attempt(
              `${route.id}-name`,
              api.updateRoute(route.id, { name: name.trim() }),
            )
          }
        />
      </Callout>
      <div className="flex gap-1">
        <Callout error={saves.failureAt(`${route.id}-up`)}>
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move Route ${label} up`}
            disabled={!moveUp}
            onClick={moveUp}
          >
            <ArrowUp />
          </Button>
        </Callout>
        <Callout error={saves.failureAt(`${route.id}-down`)}>
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move Route ${label} down`}
            disabled={!moveDown}
            onClick={moveDown}
          >
            <ArrowDown />
          </Button>
        </Callout>
        <Callout error={saves.failureAt(`${route.id}-remove`)}>
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Remove Route ${label}`}
            onClick={() => saves.attempt(`${route.id}-remove`, api.deleteRoute(route.id))}
          >
            <Trash2 />
          </Button>
        </Callout>
      </div>
      <Select
        value={routeTargetValue(route.toStageId)}
        onValueChange={(value) =>
          saves.attempt(
            `${route.id}-to`,
            api.updateRoute(route.id, { to: routeTargetOf(value) }),
          )
        }
      >
        <Callout error={saves.failureAt(`${route.id}-to`)}>
          <SelectTrigger aria-label="Goes to" className="w-full">
            <SelectValue />
          </SelectTrigger>
        </Callout>
        <SelectContent>
          <TargetItems stage={stage} stages={stages} />
        </SelectContent>
      </Select>
    </div>
  );
}

function NewRoute({ stage, stages, saves }: RoutesContext) {
  const [to, setTo] = useState<string>();
  const [name, setName] = useState("");
  const add = () => {
    if (to === undefined) return;
    saves.attempt(
      "new-route",
      api.addRoute(stage.id, name.trim(), routeTargetOf(to)).then(() => {
        setTo(undefined);
        setName("");
      }),
    );
  };
  return (
    <Field>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Select value={to ?? ""} onValueChange={setTo}>
          <SelectTrigger aria-label="New Route goes to" className="w-full">
            <SelectValue placeholder="New Route to…" />
          </SelectTrigger>
          <SelectContent>
            <TargetItems stage={stage} stages={stages} />
          </SelectContent>
        </Select>
        <Callout error={saves.failureAt("new-route")}>
          <Button variant="outline" disabled={to === undefined} onClick={add}>
            <Plus /> Add Route
          </Button>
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
