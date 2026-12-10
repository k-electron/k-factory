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
import { api, type Route, type Stage } from "../api";
import { DONE, unnamedRouteLabel } from "../place";

/** The picker value for where a Route goes: a Stage id, or DONE. */
const targetValue = (toStageId: string | null) => toStageId ?? DONE;
/** Where a picker value sends a Route: a Stage id, or null for Done. */
const targetOf = (value: string) => (value === DONE ? null : value);

/**
 * A Stage's Routes in Settings (#64): each one's name and where it goes, saved as it changes,
 * moved up or down, or removed; and a row that adds one. `attempt` shows a refusal on the card.
 */
export function RoutesField({
  stage,
  stages,
  attempt,
}: {
  stage: Stage;
  stages: Stage[];
  attempt: (work: Promise<unknown>) => void;
}) {
  const order = stage.routes.map((route) => route.id);
  /** Moves the Route at `index` one place up (-1) or down (1), if it isn't at that end. */
  const mover = (index: number, by: -1 | 1) => {
    const next = [...order];
    const [a, b] = [next[index], next[index + by]];
    if (a === undefined || b === undefined) return undefined;
    next[index] = b;
    next[index + by] = a;
    return () => attempt(api.reorderRoutes(stage.id, next));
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
              attempt={attempt}
              moveUp={mover(index, -1)}
              moveDown={mover(index, 1)}
            />
          </li>
        ))}
      </ol>
      <NewRoute stage={stage} stages={stages} attempt={attempt} />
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
  attempt,
  moveUp,
  moveDown,
}: {
  route: Route;
  stage: Stage;
  stages: Stage[];
  attempt: (work: Promise<unknown>) => void;
  moveUp: (() => void) | undefined;
  moveDown: (() => void) | undefined;
}) {
  const [name, setName] = useState(route.name);
  useEffect(() => setName(route.name), [route.name]);
  const fallback = unnamedRouteLabel(stages, route.toStageId);
  const called = route.name || fallback;
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-2">
      <Input
        aria-label="Route name"
        placeholder={fallback}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={() =>
          name.trim() !== route.name &&
          attempt(api.updateRoute(route.id, { name: name.trim() }))
        }
      />
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label={`Move Route ${called} up`}
          disabled={!moveUp}
          onClick={moveUp}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label={`Move Route ${called} down`}
          disabled={!moveDown}
          onClick={moveDown}
        >
          <ArrowDown />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label={`Remove Route ${called}`}
          onClick={() => attempt(api.deleteRoute(route.id))}
        >
          <Trash2 />
        </Button>
      </div>
      <Select
        value={targetValue(route.toStageId)}
        onValueChange={(value) =>
          attempt(api.updateRoute(route.id, { to: targetOf(value) }))
        }
      >
        <SelectTrigger aria-label="Goes to" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <TargetItems stage={stage} stages={stages} />
        </SelectContent>
      </Select>
    </div>
  );
}

function NewRoute({
  stage,
  stages,
  attempt,
}: {
  stage: Stage;
  stages: Stage[];
  attempt: (work: Promise<unknown>) => void;
}) {
  const [to, setTo] = useState<string>();
  const [name, setName] = useState("");
  const add = () => {
    if (to === undefined) return;
    attempt(
      api.addRoute(stage.id, name.trim(), targetOf(to)).then(() => {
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
        <Button variant="outline" disabled={to === undefined} onClick={add}>
          <Plus /> Add Route
        </Button>
        <Input
          aria-label="New Route name"
          className="col-span-2"
          placeholder={
            to === undefined
              ? "Its name (optional)"
              : unnamedRouteLabel(stages, targetOf(to))
          }
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
    </Field>
  );
}
