import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { LaunchOptions } from "../../../src/shared/launch-options.ts";
import {
  isSessionPolicy,
  SESSION_POLICIES,
  type SessionPolicy,
} from "../../../src/shared/pipeline.ts";
import { type AppState, api, type Stage } from "../api";
import { navigate } from "../route";
import { SESSION_POLICY_LABELS } from "../sessionPolicy";
import { LaunchOptionFields } from "./LaunchOptionFields";
import { TopBar } from "./TopBar";

/**
 * The global Pipeline: every Stage's name, Prompt, Session policy and Launch options. Changes
 * reach Sessions opened afterwards; running ones keep what they started with.
 */
export function SettingsPage({ state }: { state: AppState }) {
  return (
    <div className="flex h-full flex-col">
      <TopBar
        title="Pipeline"
        subtitle="Global settings"
        onBack={() => navigate({ page: "home" })}
      />
      <main className="flex-1 overflow-y-auto p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <p className="mx-auto mb-3 max-w-2xl text-muted-foreground text-sm">
          Prompts can use {"{{title}}"}, {"{{notes}}"} and {"{{issue}}"} from the Idea.
          Changes apply to Sessions opened from now on.
        </p>
        <ol className="mx-auto grid max-w-2xl gap-3">
          {state.stages.map((stage, index) => (
            <li key={stage.id}>
              <StageCard stage={stage} index={index} />
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}

function StageCard({ stage, index }: { stage: Stage; index: number }) {
  const [name, setName] = useState(stage.name);
  const [prompt, setPrompt] = useState(stage.prompt);
  const [policy, setPolicy] = useState<SessionPolicy>(stage.policy);
  const [launch, setLaunch] = useState<LaunchOptions>(stage.launch);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setName(stage.name);
    setPrompt(stage.prompt);
    setPolicy(stage.policy);
    setLaunch(stage.launch);
    setSaved(true);
  }, [stage]);

  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setSaved(false);
    };

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-sm">
          {index + 1}. {stage.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`stage-name-${stage.id}`}>Name</FieldLabel>
            <Input
              id={`stage-name-${stage.id}`}
              value={name}
              onChange={(event) => edit(setName)(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`stage-prompt-${stage.id}`}>Prompt</FieldLabel>
            <Textarea
              id={`stage-prompt-${stage.id}`}
              rows={4}
              className="font-mono text-xs"
              value={prompt}
              onChange={(event) => edit(setPrompt)(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Session</FieldLabel>
            <Tabs
              value={policy}
              onValueChange={(value) => {
                if (isSessionPolicy(value)) edit(setPolicy)(value);
              }}
            >
              <TabsList className="w-full">
                {SESSION_POLICIES.map((option) => (
                  <TabsTrigger key={option} value={option}>
                    {SESSION_POLICY_LABELS[option]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <FieldDescription>
              Continue carries on the Idea's last conversation, for Stages that build on
              it.
            </FieldDescription>
          </Field>
          <LaunchOptionFields
            idPrefix={`stage-${stage.id}`}
            value={launch}
            onChange={edit(setLaunch)}
          />
          <Button
            disabled={saved || name.trim() === ""}
            onClick={() =>
              void api.updateStage(stage.id, { name, prompt, policy, launch })
            }
          >
            {saved ? "Saved" : "Save"}
          </Button>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
