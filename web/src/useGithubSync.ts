import { useEffect } from "react";
import { api } from "./api";

/** How often an open board reads GitHub while it is in sight. */
const EVERY = 60_000;

/**
 * Keeps a Workspace's board in step with its Issues (#88): it reads GitHub when the board opens,
 * every minute while the page is in sight, and when the page comes back from the background.
 * What the read finds reaches the page as any other change does; a failure shows in the
 * Workspace's GitHub line, so it is not reported here.
 */
export function useGithubSync(workspaceId: string) {
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "visible")
        api.syncWorkspace(workspaceId).catch(() => {});
    };
    sync();
    const timer = setInterval(sync, EVERY);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [workspaceId]);
}
