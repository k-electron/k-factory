import { useCallback, useState } from "react";
import { ApiError } from "./api";

/** What a failed request says, in the server's words where it gave them. */
export function failureMessage(caught: unknown): string {
  return caught instanceof ApiError || caught instanceof Error
    ? caught.message
    : String(caught);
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
