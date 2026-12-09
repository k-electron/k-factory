import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  LaunchOption,
  LaunchOptions,
  LaunchOverrides,
} from "../../../src/shared/launch-options.ts";
import {
  LAUNCH_CHOICES,
  LAUNCH_OPTION_NAMES,
} from "../../../src/shared/launch-options.ts";

export const LAUNCH_OPTION_LABELS: Record<LaunchOption, string> = {
  model: "Model",
  effort: "Effort",
  advisor: "Advisor",
};

const INHERIT = "__inherit";

/** The three Launch options as Selects, in a row that wraps on a phone. */
export function LaunchOptionFields({
  value,
  onChange,
  idPrefix,
}: {
  value: LaunchOptions;
  onChange: (next: LaunchOptions) => void;
  idPrefix: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {LAUNCH_OPTION_NAMES.map((option) => (
        <Field key={option}>
          <FieldLabel htmlFor={`${idPrefix}-${option}`}>
            {LAUNCH_OPTION_LABELS[option]}
          </FieldLabel>
          <Select
            value={value[option]}
            onValueChange={(next) => onChange({ ...value, [option]: next })}
          >
            <SelectTrigger id={`${idPrefix}-${option}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LAUNCH_CHOICES[option].map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ))}
    </div>
  );
}

/**
 * A Workspace's overrides for one Stage: each option either inherits the global value, shown
 * in its label, or is set here.
 */
export function OverrideFields({
  inherited,
  value,
  onChange,
  idPrefix,
}: {
  inherited: LaunchOptions;
  value: LaunchOverrides;
  onChange: (next: LaunchOverrides) => void;
  idPrefix: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {LAUNCH_OPTION_NAMES.map((option) => (
        <Field key={option}>
          <FieldLabel htmlFor={`${idPrefix}-${option}`}>
            {LAUNCH_OPTION_LABELS[option]}
          </FieldLabel>
          <Select
            value={value[option] ?? INHERIT}
            onValueChange={(next) => {
              const { [option]: _, ...rest } = value;
              onChange(next === INHERIT ? rest : { ...rest, [option]: next });
            }}
          >
            <SelectTrigger id={`${idPrefix}-${option}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={INHERIT}>Global ({inherited[option]})</SelectItem>
              {LAUNCH_CHOICES[option].map((choice) => (
                <SelectItem key={choice} value={choice}>
                  {choice}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ))}
    </div>
  );
}
