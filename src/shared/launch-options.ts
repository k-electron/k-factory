/**
 * The Launch options a Claude Session starts with, as in k-bench. "default" passes no flag, so
 * the owner's own Claude Code settings apply. k-factory does not check which model and advisor
 * go together: Claude Code rejects a bad pairing at launch, and the terminal shows its message.
 */
export interface LaunchOptions {
  model: "default" | "fable" | "opus" | "sonnet" | "haiku";
  effort: "default" | "low" | "medium" | "high" | "xhigh" | "max";
  advisor: "default" | "off" | "fable" | "opus" | "sonnet";
}

export type LaunchOption = keyof LaunchOptions;

/** Claude Code's own model, effort and advisor: what a new Stage starts with. */
export const CLAUDE_CODE_DEFAULTS: LaunchOptions = {
  model: "default",
  effort: "default",
  advisor: "default",
};

/** The choices for each Launch option; what the API accepts. */
export const LAUNCH_CHOICES = {
  model: ["default", "fable", "opus", "sonnet", "haiku"],
  effort: ["default", "low", "medium", "high", "xhigh", "max"],
  advisor: ["default", "off", "fable", "opus", "sonnet"],
} as const satisfies { [K in LaunchOption]: readonly LaunchOptions[K][] };

export const LAUNCH_OPTION_NAMES: readonly LaunchOption[] = [
  "model",
  "effort",
  "advisor",
];

/** A Workspace override: each Launch option either set, or left to the global Stage's value. */
export type LaunchOverrides = Partial<LaunchOptions>;

/** Whether `value` is one of the choices for `option`. */
export function isLaunchChoice<K extends LaunchOption>(
  option: K,
  value: unknown,
): value is LaunchOptions[K] {
  return (LAUNCH_CHOICES[option] as readonly unknown[]).includes(value);
}

/** Throws a RangeError naming the first Launch option that isn't one of its choices. */
export function assertLaunchOptions(value: unknown): asserts value is LaunchOptions {
  checkLaunchOptions(value, false);
}

/** As assertLaunchOptions, but an option may be left out, as in a Workspace override. */
export function assertLaunchOverrides(value: unknown): asserts value is LaunchOverrides {
  checkLaunchOptions(value, true);
}

function checkLaunchOptions(value: unknown, mayLeaveOut: boolean): void {
  const options = (typeof value === "object" && value !== null ? value : {}) as Record<
    string,
    unknown
  >;
  for (const option of LAUNCH_OPTION_NAMES) {
    const choice = options[option];
    if (mayLeaveOut && choice === undefined) continue;
    if (!isLaunchChoice(option, choice)) throw new RangeError(`Bad ${option}`);
  }
}

/** The Launch options a Stage runs with in a Workspace: the Stage's, then its overrides. */
export function effectiveLaunchOptions(
  stage: LaunchOptions,
  overrides: LaunchOverrides | undefined,
): LaunchOptions {
  return { ...stage, ...(overrides ?? {}) };
}

/**
 * Whether `options` turn the advisor off. There is no flag for that, so the Session's launcher
 * sets CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1: leaving out `--advisor` is not enough when the
 * Owner's own settings turn the advisor on.
 */
export function disablesAdvisor(options: LaunchOptions): boolean {
  return options.advisor === "off";
}

/** The Claude Code flags that `options` map to. Advisor off adds none (see disablesAdvisor). */
export function launchFlags(options: LaunchOptions): string[] {
  return [
    ...(options.model === "default" ? [] : ["--model", options.model]),
    ...(options.effort === "default" ? [] : ["--effort", options.effort]),
    ...(options.advisor === "default" || options.advisor === "off"
      ? []
      : ["--advisor", options.advisor]),
  ];
}

/** Whether two sets of Launch options agree on every option. */
export function sameLaunchOptions(a: LaunchOptions, b: LaunchOptions): boolean {
  return LAUNCH_OPTION_NAMES.every((name) => a[name] === b[name]);
}
