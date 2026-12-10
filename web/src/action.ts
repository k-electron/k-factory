import { useCallback, useState } from "react";

/** What a failed request says, in the server's words where it gave them. */
export function failureMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : String(caught);
}

/**
 * Runs one of the Owner's actions and keeps why it failed, so the control can say so beside
 * itself (ticket 170). `run` resolves true once the action worked, and false when it failed.
 */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = useCallback(async (act: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(undefined);
    try {
      await act();
      return true;
    } catch (caught) {
      setError(failureMessage(caught));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => setError(undefined), []);
  return { busy, error, run, clear };
}

/**
 * For a card whose controls each save on their own: runs one control's request and keeps which
 * control the last failure belongs to, so it shows at that control (ticket 205). `failureAt`
 * gives a control's failure, or nothing.
 */
export function useFailureAt() {
  const [failure, setFailure] = useState<{ at: string; error: string }>();
  const attempt = useCallback((at: string, work: Promise<unknown>) => {
    setFailure(undefined);
    work.catch((caught: unknown) => setFailure({ at, error: failureMessage(caught) }));
  }, []);
  const failureAt = (control: string) =>
    failure?.at === control ? failure.error : undefined;
  return { attempt, failureAt };
}
