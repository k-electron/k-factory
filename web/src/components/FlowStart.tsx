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
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      {flows.length > 1 ? (
        <Field>
          <FieldLabel htmlFor={pickerId}>Flow</FieldLabel>
          <Select value={flow.id} onValueChange={setPickedId} disabled={moving.busy}>
            <SelectTrigger id={pickerId} className="w-full pointer-coarse:h-11">
              <SelectValue>
                <FlowDot color={flow.color} />
                {flow.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {flows.map((each) => (
                <SelectItem
                  key={each.id}
                  value={each.id}
                  textValue={each.name}
                  className="py-2 whitespace-normal"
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
        </Field>
      ) : null}
      <Callout error={starting.error}>
        <HostButton
          size="lg"
          variant={primary ? "default" : "outline"}
          className="w-full"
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
