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

/** One control of a `useFailureAt` card: its request, and its last failure, if that was its. */
export interface FailingControl {
  attempt: (work: Promise<unknown>) => void;
  error: string | undefined;
}

/**
 * For a card whose controls each act on their own: runs one control's request and keeps which
 * control the last failure belongs to, so it shows at that control (ticket 205). `at(key)` gives
 * one control's handle, so its request and its Callout name it once; `busy` while a request runs.
 */
export function useFailureAt() {
  const [failure, setFailure] = useState<{ at: string; error: string }>();
  const [running, setRunning] = useState(0);
  const at = (key: string): FailingControl => ({
    attempt: (work) => {
      setFailure(undefined);
      setRunning((count) => count + 1);
      work
        .catch((caught: unknown) =>
          setFailure({ at: key, error: failureMessage(caught) }),
        )
        .finally(() => setRunning((count) => count - 1));
    },
    error: failure?.at === key ? failure.error : undefined,
  });
  return { at, busy: running > 0 };
}
