// `pnpm ci:local` (ticket 250): not built yet.

export interface CiStep {
  name: string;
  command: string;
  args: string[];
}

export interface StepResult {
  name: string;
  command: string;
  args: string[];
  passed: boolean;
  ms: number;
  output: string;
  tests?: Record<string, number>;
}

export interface CiReport {
  passed: boolean;
  ms: number;
  steps: StepResult[];
}

export const OSV_SCAN_ARGS: string[] = [];

export function ciSteps(_osvScanner: string): CiStep[] {
  throw new Error("not built");
}

export async function runCiLocal(
  _steps: CiStep[],
  _exec: (step: CiStep) => Promise<{ ok: boolean; output: string }>,
  _now: () => number,
): Promise<CiReport> {
  throw new Error("not built");
}

export function ciComment(_sha: string, _report: CiReport, _machine: string): string {
  throw new Error("not built");
}

export function commentRefusal(_at: {
  pr: number;
  dirty: boolean;
  head: string;
  prHead: string;
}): string | undefined {
  throw new Error("not built");
}

export function pinnedOsvScanner(
  _pins: string,
  _platform: string,
  _arch: string,
): { version: string; asset: string; sha256: string } {
  throw new Error("not built");
}

export function checkOsvScanner(_binary: string, _sha256: string): void {
  throw new Error("not built");
}
