import { ServerOff } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { timeWords } from "../ago";
import type { HostView } from "../api";
import { HostContext } from "./hostContext";
import { PageNotice } from "./PageNotice";

/** How often the data's age is worked out again while the notice shows; ages count minutes. */
const AGE_TICK_MS = 15_000;

/**
 * Tells a screen reader that the Host can't be reached, once (design language 3.2): one status
 * region, mounted with the app and empty, takes the words as the Host is lost, since a region
 * added with its words already in it may never be read out. The age, which keeps changing,
 * stays on the notice.
 */
export function HostAnnouncement() {
  const host = useContext(HostContext);
  return (
    <p role="status" className="sr-only">
      {host.lost
        ? `Can't reach the Host. ${host.readAt === null ? "Nothing has loaded yet." : "The page updates by itself once it answers."}`
        : null}
    </p>
  );
}

/**
 * The Host unreachable notice while it lasts (design language 3.2): what's shown stays, marked
 * with its age, and it goes once the Host answers. It can't be dismissed, and it outranks every
 * other page notice. HostAnnouncement tells a screen reader, so the notice isn't a live region.
 * With nothing read yet it offers Retry.
 */
export function HostNotice() {
  const host = useContext(HostContext);
  return (
    <PageNotice about={host.lost ? host : null} isHostNotice>
      {(shown) => <HostWords host={shown} />}
    </PageNotice>
  );
}

function HostWords({ host }: { host: HostView }) {
  const now = useNow(AGE_TICK_MS);
  return (
    <>
      <ServerOff />
      <AlertTitle>Can't reach the Host</AlertTitle>
      <AlertDescription>
        {host.readAt === null ? (
          <>
            <p>Nothing has loaded yet. It loads by itself once the Host answers.</p>
            <Button
              size="sm"
              className="mt-1 h-9 pointer-coarse:h-11"
              onClick={host.retry}
            >
              Retry
            </Button>
          </>
        ) : (
          <p>
            Last read {timeWords(host.readAt, now)}. The page updates by itself once the
            Host answers.
          </p>
        )}
      </AlertDescription>
    </>
  );
}

/** The time now, drawn again every `ms`. */
function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return Math.max(now, Date.now());
}
