import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DECISION_FLOW_NAMES } from "../../../src/shared/decisions.ts";
import { useAction } from "../action";
import { type AppState, api, type Idea } from "../api";
import { Callout } from "./Callout";

/**
 * Adds a decision under an Idea (#91), as `/wayfinder` would file one: a child Idea on Decide,
 * Prototype or Research, whose Issue opens under the Idea's.
 */
export function AddDecision({ idea, flows }: { idea: Idea; flows: AppState["flows"] }) {
  const decisionFlows = DECISION_FLOW_NAMES.flatMap((name) =>
    flows.filter((flow) => flow.name === name),
  );
  const [title, setTitle] = useState("");
  const [flowId, setFlowId] = useState(decisionFlows[0]?.id ?? "");
  const adding = useAction();

  const add = async () => {
    if (await adding.run(() => api.addChild(idea.id, title.trim(), flowId))) setTitle("");
  };

  return (
    <FieldSet className="gap-3">
      <FieldLegend>Add a decision</FieldLegend>
      <Field>
        <FieldLabel htmlFor="decision-title">Decision</FieldLabel>
        <Callout error={adding.error}>
          <Input
            id="decision-title"
            placeholder="What needs deciding?"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Callout>
      </Field>
      <Field>
        <FieldLabel htmlFor="decision-flow">Runs on</FieldLabel>
        <Select value={flowId} onValueChange={setFlowId}>
          <SelectTrigger id="decision-flow" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {decisionFlows.map((flow) => (
              <SelectItem key={flow.id} value={flow.id}>
                {flow.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Button
        variant="outline"
        className="w-full"
        disabled={adding.busy || title.trim() === "" || flowId === ""}
        onClick={() => void add()}
      >
        <Plus />
        Add decision
      </Button>
    </FieldSet>
  );
}
