import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DECISION_FLOW_NAMES } from "../../../src/shared/decisions.ts";
import { useAction } from "../action";
import { type AppState, api, type Idea } from "../api";
import { setDecisionDraft, useDecisionDraft } from "../decisionDraft";
import { useStepHere } from "../route";
import { Callout } from "./Callout";
import { FlowSelect } from "./FlowPicker";
import { HostButton } from "./HostWait";

/**
 * Adds a decision under an Idea (#91), as `/wayfinder` would file one: a child Idea on Decide,
 * Prototype or Research, whose Issue opens under the Idea's. A rare job, so one outline Button
 * under the Idea's Children opens a "New decision" Dialog (ticket 255, Storyboard 8, steps 1
 * and 2). The Dialog is a step the phone's Back closes (ticket 435); what is typed stays on the
 * Device as a draft until the child exists, and a failed add keeps it open, saying why at the
 * field (§3.5, §3.10).
 */
export function AddDecision({
  idea,
  flows,
  onAdded,
}: {
  idea: Idea;
  flows: AppState["flows"];
  /** Runs with the child's id once it exists and the Dialog has closed. */
  onAdded?: (childId: string) => void;
}) {
  const step = useStepHere(`add-decision:${idea.id}`);
  const adding = useAction();
  return (
    <Dialog
      open={step.shown}
      onOpenChange={(open) => {
        if (open) return step.show();
        step.close();
        adding.clear();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <Plus /> Add decision
        </Button>
      </DialogTrigger>
      {/* On a phone it sits at the top, so it grows only downwards and stays above the keyboard. */}
      <DialogContent className="max-md:top-[max(--spacing(4),env(safe-area-inset-top))] max-md:translate-y-0 md:max-w-sm">
        {step.shown ? (
          <NewDecision
            idea={idea}
            flows={flows}
            adding={adding}
            onCancel={step.close}
            onAdded={(childId) => step.leave(() => onAdded?.(childId))}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function NewDecision({
  idea,
  flows,
  adding,
  onCancel,
  onAdded,
}: {
  idea: Idea;
  flows: AppState["flows"];
  adding: ReturnType<typeof useAction>;
  onCancel: () => void;
  onAdded: (childId: string) => void;
}) {
  const decisionFlows = DECISION_FLOW_NAMES.flatMap((name) =>
    flows.filter((flow) => flow.name === name),
  );
  const title = useDecisionDraft(idea.id);
  const [flowId, setFlowId] = useState(decisionFlows[0]?.id ?? "");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (title.trim() === "" || flowId === "") return;
    let child: Idea | undefined;
    if (
      await adding.run(
        async () => (child = await api.addChild(idea.id, title.trim(), flowId)),
      )
    ) {
      setDecisionDraft(idea.id, "");
      if (child) onAdded(child.id);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>New decision</DialogTitle>
        <DialogDescription>Under {idea.title}</DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="decision-title">Decision</FieldLabel>
        <Callout error={adding.error}>
          <Input
            id="decision-title"
            placeholder="What needs deciding?"
            className="pointer-coarse:h-11"
            value={title}
            onChange={(event) => setDecisionDraft(idea.id, event.target.value)}
          />
        </Callout>
      </Field>
      <Field>
        <FieldLabel htmlFor="decision-flow">Runs on</FieldLabel>
        <FlowSelect
          id="decision-flow"
          flows={decisionFlows}
          value={flowId}
          onValueChange={setFlowId}
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <HostButton
          type="submit"
          busy={adding.busy}
          disabled={title.trim() === "" || flowId === ""}
          className="pointer-coarse:h-11"
        >
          <Plus /> Add decision
        </HostButton>
      </div>
    </form>
  );
}
