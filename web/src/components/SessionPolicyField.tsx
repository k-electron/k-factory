import type * as React from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  isSessionPolicy,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";

/** Fresh or Continue as a switch, with what the choice means underneath. */
export function SessionPolicyField({
  value,
  onChange,
  canContinue = true,
  children,
}: {
  value: SessionPolicy;
  onChange: (next: SessionPolicy) => void;
  /** False when there is no conversation to carry on. */
  canContinue?: boolean;
  /** What the chosen policy does. */
  children: React.ReactNode;
}) {
  return (
    <Field>
      <FieldLabel>Session policy</FieldLabel>
      <Tabs
        value={value}
        onValueChange={(next) => {
          if (isSessionPolicy(next)) onChange(next);
        }}
      >
        <TabsList className="w-full">
          {SESSION_POLICIES.map((option) => (
            <TabsTrigger
              key={option}
              value={option}
              disabled={option === "continue" && !canContinue}
            >
              {SESSION_POLICY_LABELS[option]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <FieldDescription>{children}</FieldDescription>
    </Field>
  );
}
