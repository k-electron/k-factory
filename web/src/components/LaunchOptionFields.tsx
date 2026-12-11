import type { ComponentProps } from "react";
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
import { LAUNCH_OPTION_LABELS } from "../launchOptions";
import { Callout } from "./Callout";
import { HostSelectTrigger } from "./HostWait";

const INHERIT = "__inherit";

type Props = {
  idPrefix: string;
  /** Why the last change failed, shown at the option that was changed (ticket 205). */
  failure?: { option: LaunchOption; error: string };
  /**
   * True where each choice is itself a save to the Host, as in a Stage's editor: while the Host
   * can't be reached the Selects are off and say they wait (ticket 215).
   */
  savesToHost?: boolean;
} & (
  | {
      /** The global Launch options of a Stage: every option is set. */
      value: LaunchOptions;
      onChange: (next: LaunchOptions, changed: LaunchOption) => void;
      inherited?: undefined;
    }
  | {
      /** A Workspace's Overrides for a Stage: an unset option inherits the global value. */
      value: LaunchOverrides;
      onChange: (next: LaunchOverrides, changed: LaunchOption) => void;
      inherited: LaunchOptions;
    }
);

/**
 * The three Launch options as Selects, in a row. Given `inherited`, it edits a Workspace's
 * Overrides: each Select also offers the global value, shown in its label, and choosing it
 * unsets the option.
 */
export function LaunchOptionFields(props: Props) {
  const { idPrefix, value } = props;
  const Trigger = props.savesToHost ? NarrowHostTrigger : SelectTrigger;
  const change = (option: LaunchOption, choice: string) => {
    if (props.inherited === undefined) {
      props.onChange({ ...props.value, [option]: choice }, option);
      return;
    }
    const { [option]: _, ...rest } = props.value;
    props.onChange(choice === INHERIT ? rest : { ...rest, [option]: choice }, option);
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {LAUNCH_OPTION_NAMES.map((option) => (
        <Field key={option}>
          <FieldLabel htmlFor={`${idPrefix}-${option}`}>
            {LAUNCH_OPTION_LABELS[option]}
          </FieldLabel>
          <Select
            value={value[option] ?? INHERIT}
            onValueChange={(choice) => change(option, choice)}
          >
            <Callout
              error={props.failure?.option === option ? props.failure.error : undefined}
            >
              <Trigger id={`${idPrefix}-${option}`} className="w-full">
                <SelectValue />
              </Trigger>
            </Callout>
            <SelectContent>
              {props.inherited !== undefined ? (
                <SelectItem value={INHERIT}>
                  Global ({props.inherited[option]})
                </SelectItem>
              ) : null}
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

/** A Launch option's trigger, a third of a row: too narrow for the words, so its icon says it. */
function NarrowHostTrigger(props: ComponentProps<typeof SelectTrigger>) {
  return <HostSelectTrigger {...props} narrow />;
}
