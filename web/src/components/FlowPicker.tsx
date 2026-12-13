import { ArrowRight } from "lucide-react";
import { useId, useState } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Flow } from "../../../src/shared/api.ts";
import type { useFailureAt } from "../action";
import type { Idea } from "../api";
import { startOnFlow } from "../move";
import { Callout } from "./Callout";
import { FlowDot } from "./FlowDot";
import { HostButton } from "./HostWait";

/**
 * Starts an Idea from the Idea queue on one of `flows` (ticket 253): a picker of the Flows,
 * opening on the first (Grill, the main one), and one Start whose words follow the pick. The
 * Flows are a set that grows, so they are picked from one list and started by one button
 * rather than a button each (design language §2, ADR 0047). With one Flow there is nothing to
 * pick, so only its Start shows. Picking stays on this Device and is live while the Host can't
 * be reached; Start waits for it (§3.3), and a failed start says why at Start and keeps the
 * pick (§3.10).
 */
export function FlowStart({
  idea,
  flows,
  moving,
  primary,
}: {
  idea: Idea;
  /** The Flows the Idea can start on, in order; at least one. */
  flows: readonly Flow[];
  /** The sheet's Moves, so one runs at a time and each failure shows at its own control. */
  moving: ReturnType<typeof useFailureAt>;
  /** Whether Start is the sheet's primary action. */
  primary: boolean;
}) {
  const pickerId = useId();
  const [pickedId, setPickedId] = useState(flows[0]?.id);
  // A Flow that goes while picked gives way to the first.
  const flow = flows.find((each) => each.id === pickedId) ?? flows[0];
  const starting = moving.at("start");
  if (!flow) return null;
  return (
    // Stacked at every width, so Start's words changing with the pick never move the picker.
    <div className="grid gap-2">
      {flows.length > 1 ? (
        <Field>
          <FieldLabel htmlFor={pickerId}>Flow</FieldLabel>
          <FlowSelect
            id={pickerId}
            flows={flows}
            value={flow.id}
            onValueChange={setPickedId}
            disabled={moving.busy}
          />
        </Field>
      ) : null}
      <Callout error={starting.error}>
        <HostButton
          size="lg"
          variant={primary ? "default" : "outline"}
          className="w-full"
          busy={starting.busy}
          disabled={moving.busy}
          onClick={() => starting.attempt(startOnFlow(idea, flow))}
        >
          Start {flow.name}
          <ArrowRight />
        </HostButton>
      </Callout>
    </div>
  );
}

/**
 * One of `flows`, picked from a list (design language §2.3): each with its colour dot, its name
 * and its line on when to pick it (ticket 253), the trigger showing the dot and name of the one
 * picked. Wherever the Owner picks a Flow it looks the same (principle 25).
 */
export function FlowSelect({
  id,
  flows,
  value,
  onValueChange,
  disabled,
}: {
  id: string;
  flows: readonly Flow[];
  value: string;
  onValueChange: (flowId: string) => void;
  disabled?: boolean;
}) {
  const picked = flows.find((each) => each.id === value);
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} className="w-full pointer-coarse:data-[size=default]:h-11">
        <SelectValue>
          {picked ? (
            <>
              <FlowDot color={picked.color} />
              {picked.name}
            </>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {flows.map((each) => (
          <SelectItem
            key={each.id}
            value={each.id}
            textValue={each.name}
            className="whitespace-normal py-2"
          >
            <span className="grid gap-0.5">
              <span className="flex items-center gap-2">
                <FlowDot color={each.color} />
                {each.name}
              </span>
              {each.description ? (
                <span className="pl-4 text-muted-foreground text-xs">
                  {each.description}
                </span>
              ) : null}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
