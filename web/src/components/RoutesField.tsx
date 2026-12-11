import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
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
import { HostButton, useHostWait, WaitingWords } from "./HostWait";

/** What every part of a Stage's Routes field needs: the Stage, all Stages, and the card's saves. */
interface RoutesContext {
  stage: Stage;
  stages: Stage[];
  /** Runs each control's save, and gives its failure back at that control. */
  saves: ReturnType<typeof useFailureAt>;
}

/**
 * A Stage's Routes in Settings (#64): each one's name and where it goes, saved as it changes,
 * moved up or down, or removed; and a row that adds one. A refusal shows at the control used.
 */
export function RoutesField({ stage, stages, saves }: RoutesContext) {
  const order = stage.routes.map((route) => route.id);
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
              upOrder={swapped(order, index, -1)}
              downOrder={swapped(order, index, 1)}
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
  upOrder,
  downOrder,
}: RoutesContext & {
  route: Route;
  /** The Stage's Route order with this one a place higher; undefined for the first. */
  upOrder: string[] | undefined;
  /** The Stage's Route order with this one a place lower; undefined for the last. */
  downOrder: string[] | undefined;
}) {
  const naming = saves.at(`${route.id}-name`);
  const up = saves.at(`${route.id}-up`);
  const down = saves.at(`${route.id}-down`);
  const removing = saves.at(`${route.id}-remove`);
  const going = saves.at(`${route.id}-to`);
  const [name, setName] = useState(route.name);
  useEffect(() => setName(route.name), [route.name]);
  const fallback = unnamedRouteLabel(stages, route.toStageId);
  const label = route.name || fallback;
  // Changing where a Route goes waits for the Host while it can't be reached (ticket 215).
  const host = useHostWait();
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-2">
      <Callout error={naming.error}>
        <Input
          aria-label="Route name"
          placeholder={fallback}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() =>
            name.trim() !== route.name &&
            naming.attempt(api.updateRoute(route.id, { name: name.trim() }))
          }
        />
      </Callout>
      <div className="flex gap-1">
        <Callout error={up.error}>
          <HostButton
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move Route ${label} up`}
            disabled={!upOrder}
            onClick={() => upOrder && up.attempt(api.reorderRoutes(stage.id, upOrder))}
          >
            <ArrowUp />
          </HostButton>
        </Callout>
        <Callout error={down.error}>
          <HostButton
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Move Route ${label} down`}
            disabled={!downOrder}
            onClick={() =>
              downOrder && down.attempt(api.reorderRoutes(stage.id, downOrder))
            }
          >
            <ArrowDown />
          </HostButton>
        </Callout>
        <Callout error={removing.error}>
          <HostButton
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={`Remove Route ${label}`}
            onClick={() => removing.attempt(api.deleteRoute(route.id))}
          >
            <Trash2 />
          </HostButton>
        </Callout>
      </div>
      <Select
        value={routeTargetValue(route.toStageId)}
        disabled={host.waits}
        onValueChange={(value) =>
          going.attempt(api.updateRoute(route.id, { to: routeTargetOf(value) }))
        }
      >
        <Callout error={going.error}>
          <SelectTrigger
            aria-label="Goes to"
            className="relative w-full"
            aria-describedby={host.describedBy}
          >
            <WaitingWords waits={host.waits} lineId={host.lineId} start>
              <SelectValue />
            </WaitingWords>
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
        <Select value={to ?? ""} onValueChange={setTo}>
          <SelectTrigger aria-label="New Route goes to" className="w-full">
            <SelectValue placeholder="New Route to…" />
          </SelectTrigger>
          <SelectContent>
            <TargetItems stage={stage} stages={stages} />
          </SelectContent>
        </Select>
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
