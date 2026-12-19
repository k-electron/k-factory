import { CircleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { UpdateProgress } from "../../../src/shared/api.ts";
import { useAction } from "../action";
import { api, type VersionInfo } from "../api";
import { reducedMotion } from "../motion";
import { lastUpdateWords, progressOf, runningWords, UPDATE_STEPS } from "../version";
import { Callout } from "./Callout";
import { HostButton } from "./HostWait";
import { Meter } from "./Meter";
import { SettingsSection } from "./SettingsSection";
import { TO_VERSION } from "./UpdateFailedNotice";

/** How often the Version reads again while an update runs (ticket 390). */
const FOLLOW_MS = 2000;

/**
 * The commit the Host runs and how its last update went (#8), with Update now where the Host
 * has an update to start (ticket 390). While a run lasts, hourly or pressed, its bar takes
 * the Button's place and the Version reads again every 2 s. While the server restarts it can't
 * be read: the bar stays at the step last read, and the result shows once it answers.
 */
export function VersionSection({ step }: { step: number }) {
  const [version, setVersion] = useState<VersionInfo>();
  const [error, setError] = useState<string>();
  // The last record when Update now was pressed: the run has ended once the record is newer.
  const [pressed, setPressed] = useState<{ before: number }>();
  // The step last read, kept while the restarting server can't be read.
  const lastStep = useRef<UpdateProgress | null>(null);
  const starting = useAction();
  useEffect(() => {
    api.version().then(setVersion, (caught) => setError((caught as Error).message));
  }, []);

  const recordAt = version?.lastUpdate?.at ?? 0;
  const ended =
    pressed !== undefined && version?.updating === null && recordAt > pressed.before;
  const following = version?.updating != null || (pressed !== undefined && !ended);
  if (version?.updating) lastStep.current = version.updating;
  useEffect(() => {
    if (!following) return;
    const timer = window.setInterval(() => {
      // A read that fails is the restart: the Host-lost notice says so, and this keeps asking.
      api.version().then(setVersion, () => {});
    }, FOLLOW_MS);
    return () => window.clearInterval(timer);
  }, [following]);
  useEffect(() => {
    if (ended) {
      setPressed(undefined);
      lastStep.current = null;
    }
  }, [ended]);

  // From Home's failed-Update notice, Settings opens at the Version (ticket 176), once it says
  // how the last Update went; the scroll glides unless motion is reduced.
  const known = version !== undefined || error !== undefined;
  useEffect(() => {
    if (!known || window.history.state?.section !== TO_VERSION.section) return;
    document
      .getElementById("version")
      ?.closest("section")
      ?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
  }, [known]);

  const press = () =>
    void starting.run(async () => {
      const before = recordAt;
      await api.updateNow();
      setPressed({ before });
    });
  const running = following ? (version?.updating ?? lastStep.current) : null;
  const progress = following ? progressOf(running?.step ?? "fetch") : undefined;

  return (
    <SettingsSection id="version" step={step} title="Version" className="grid gap-1">
      {/* A page notice, since reading the version isn't something the Owner did (3.10). */}
      {error && (
        <Alert variant="destructive" role="alert">
          <CircleAlert />
          <AlertTitle>Can't read the version</AlertTitle>
          <AlertDescription>{error}. Reload Settings to try again.</AlertDescription>
        </Alert>
      )}
      {version && (
        <>
          <p className="break-words font-mono text-code">
            {runningWords(version.running, Date.now())}
          </p>
          {/* A status region, so the result of Update now is heard where it shows. */}
          <p role="status" className="text-muted-foreground">
            {lastUpdateWords(version.lastUpdate, Date.now())}
          </p>
          {version.canUpdate && (
            // One height for the Button and the bar, so neither shifts the page (1.6).
            <div className="mt-2 flex min-h-11 flex-col justify-center">
              {progress ? (
                <div className="grid gap-1.5">
                  <p id="update-progress" className="text-sm">
                    {progress.words}
                  </p>
                  <Meter
                    aria-labelledby="update-progress"
                    aria-valuetext={`Step ${progress.place} of ${UPDATE_STEPS}`}
                    value={(progress.place / UPDATE_STEPS) * 100}
                  />
                </div>
              ) : (
                <Callout error={starting.error}>
                  {/* Outline: Appearance is the tab's primary, and an Update goes back on
                      failure, so it isn't confirmed first (3.4, 9). */}
                  <HostButton
                    variant="outline"
                    className="self-start pointer-coarse:h-11"
                    busy={starting.busy}
                    onClick={press}
                  >
                    Update now
                  </HostButton>
                </Callout>
              )}
            </div>
          )}
        </>
      )}
    </SettingsSection>
  );
}
