import { ArrowRight } from "lucide-react";
import { useId, useState } from "react";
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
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
 * Flows are a set that grows, past about ten at three times their number, so they are picked
 * from one Combobox (ticket 438) and started by one button rather than a button each (design
 * language §2, the worked example; ADR 0047). With one Flow there is nothing to pick, so only
 * its Start shows. Under the picker the picked Flow's driver says when to pick it, so the Owner
 * reads why before Start without opening the list (ADR 0072); it fades in anew with each pick.
 * Picking stays on this Device and is live while the Host can't be reached; Start waits for it
 * (§3.3), and a failed start says why at Start and keeps the pick (§3.10).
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
  const driverId = useId();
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
          <FlowCombobox
            id={pickerId}
            flows={flows}
            value={flow}
            onValueChange={(picked) => setPickedId(picked.id)}
            disabled={moving.busy}
            describedBy={flow.description ? driverId : undefined}
          />
          {flow.description ? (
            <FieldDescription
              key={flow.id}
              id={driverId}
              className="animate-in fade-in-0 duration-(--motion-open-duration) ease-(--motion-open-easing)"
            >
              {flow.description}
            </FieldDescription>
          ) : null}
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
 * One of `flows`, picked from a Combobox (design language §2.3, ticket 438): the Select's rows
 * under a filter that takes no focus when a tap opens it, so a phone's keyboard stays down until
 * the Owner taps the filter. The trigger shows the picked Flow's dot and name.
 */
function FlowCombobox({
  id,
  flows,
  value,
  onValueChange,
  disabled,
  describedBy,
}: {
  id: string;
  flows: readonly Flow[];
  value: Flow;
  onValueChange: (flow: Flow) => void;
  disabled?: boolean;
  /** The id of the picked Flow's driver under the trigger. */
  describedBy?: string;
}) {
  return (
    <Combobox
      items={[...flows]}
      value={value}
      onValueChange={(picked) => {
        if (picked) onValueChange(picked);
      }}
      itemToStringLabel={(flow) => flow.name}
      isItemEqualToValue={(item, picked) => item.id === picked.id}
      disabled={disabled}
    >
      <ComboboxTrigger id={id} className="w-full" aria-describedby={describedBy}>
        <ComboboxValue>
          {(picked: Flow | null) =>
            picked ? (
              <>
                <FlowDot color={picked.color} />
                {picked.name}
              </>
            ) : null
          }
        </ComboboxValue>
      </ComboboxTrigger>
      <ComboboxContent aria-label="Flows">
        <ComboboxInput placeholder="Filter" aria-label="Filter" />
        <ComboboxEmpty>No Flow matches</ComboboxEmpty>
        <ComboboxList>
          {(each: Flow) => (
            <ComboboxItem key={each.id} value={each} className="whitespace-normal py-2">
              <FlowRow flow={each} />
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** A Flow as both pickers list it: its dot, its name and its driver, its line on when to pick it. */
function FlowRow({ flow }: { flow: Flow }) {
  return (
    <span className="grid gap-0.5">
      <span className="flex items-center gap-2">
        <FlowDot color={flow.color} />
        {flow.name}
      </span>
      {flow.description ? (
        <span className="pl-4 text-muted-foreground text-xs">{flow.description}</span>
      ) : null}
    </span>
  );
}

/**
 * One of a smaller set of `flows`, picked from a Select (design language §2.3): Add decision's
 * Flows that answer a question, nine at three times. Its rows are the Combobox's, each with its
 * colour dot, its name and its line on when to pick it (ticket 253), so wherever the Owner picks
 * a Flow it looks the same (principle 25).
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
            <FlowRow flow={each} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
