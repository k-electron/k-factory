import { type ReactNode, useId } from "react";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import {
  isSessionPolicy,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { useHostWait, WaitingAtLabel } from "./HostWait";

/**
 * Fresh or Continue as a RadioGroup, each option with its line of what it does (design language
 * 2.3, ticket 181). The whole option is the target, its line its description to a screen reader.
 * A chosen option is drawn as Selected (1.1). Given `savesToHost`, choosing saves, so while the
 * Host can't be reached neither option can be chosen and the legend's row says it waits
 * (ticket 215).
 */
export function SessionPolicyField({
  value,
  onChange,
  lines,
  canContinue = true,
  savesToHost = false,
  children,
}: {
  value: SessionPolicy;
  onChange: (next: SessionPolicy) => void;
  /** What each policy does, under its name. */
  lines: Record<SessionPolicy, ReactNode>;
  /** False when there is no conversation to carry on. */
  canContinue?: boolean;
  /** True where choosing is itself a save to the Host, as in a Stage's editor. */
  savesToHost?: boolean;
  /** What follows whichever is chosen. */
  children?: ReactNode;
}) {
  const id = useId();
  const host = useHostWait();
  const waits = savesToHost && host.waits;
  return (
    <FieldSet className="gap-3">
      <FieldLegend id={`${id}-legend`} variant="label" className="relative mb-0 w-full">
        Session policy
        {savesToHost ? <WaitingAtLabel waits={waits} lineId={host.lineId} /> : null}
      </FieldLegend>
      <RadioGroup
        aria-labelledby={`${id}-legend`}
        value={value}
        disabled={waits}
        onValueChange={(next) => {
          if (isSessionPolicy(next)) onChange(next);
        }}
        className="gap-2"
      >
        {SESSION_POLICIES.map((option) => (
          <FieldLabel
            key={option}
            htmlFor={`${id}-${option}`}
            className="has-data-[state=checked]:border-foreground has-data-[state=checked]:bg-accent dark:has-data-[state=checked]:bg-accent"
          >
            <Field orientation="horizontal" className="items-start gap-3">
              <RadioGroupItem
                value={option}
                id={`${id}-${option}`}
                aria-labelledby={`${id}-${option}-title`}
                aria-describedby={cn(`${id}-${option}-line`, waits && host.lineId)}
                disabled={option === "continue" && !canContinue}
                className="mt-0.5"
              />
              <FieldContent className="gap-0.5">
                <FieldTitle id={`${id}-${option}-title`}>
                  {SESSION_POLICY_LABELS[option]}
                </FieldTitle>
                <FieldDescription id={`${id}-${option}-line`}>
                  {lines[option]}
                </FieldDescription>
              </FieldContent>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
      {children ? <FieldDescription>{children}</FieldDescription> : null}
    </FieldSet>
  );
}
