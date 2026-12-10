import { ServerOff } from "lucide-react";
import { createContext, useContext, useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ago } from "../ago";
import type { HostView } from "../api";
import { usePresence } from "./presence";

/** How often the data's age is worked out again while the notice shows; ages count minutes. */
const AGE_TICK_MS = 15_000;

/** Whether the Host can be reached, for every page's TopBar (ticket 171). */
export const HostContext = createContext<HostView>({
  lost: false,
  readAt: null,
  retry: () => {},
});

/**
 * The Host unreachable notice while it lasts (design language 3.2): what's shown stays, marked
 * with its age. It outranks every other page notice, so the TopBar draws it in their place.
 */
export function useHostNotice() {
  const host = useContext(HostContext);
  const { shown, leaving } = usePresence(host.lost ? host : null);
  return shown ? <HostNotice host={shown} leaving={leaving} /> : null;
}

/**
 * Tells a screen reader that the Host can't be reached, once (design language 3.2): one status
 * region, mounted with the app and empty, takes the words as the Host is lost, since a region
 * added with its words already in it may never be read out. The age, which keeps changing,
 * stays on the band.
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
 * Floats under the TopBar over the content, so nothing shifts, slides in as it arrives and
 * fades once the Host answers. It can't be dismissed. HostAnnouncement tells a screen reader,
 * so the band isn't a live region. With nothing read yet it offers Retry.
 */
function HostNotice({ host, leaving }: { host: HostView; leaving: boolean }) {
  const now = useNow(AGE_TICK_MS);
  return (
    <Alert
      role={undefined}
      data-state={leaving ? "closed" : "open"}
      className={cn(
        "absolute inset-x-2 top-full z-30 mt-2 w-auto border-status-attention text-status-attention duration-(--motion-open-duration) ease-(--motion-open-easing)",
        leaving
          ? "fade-out-0 animate-out duration-(--motion-close-duration) ease-(--motion-close-easing)"
          : "fade-in-0 slide-in-from-top-2 animate-in",
      )}
    >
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
            Last read {ago(host.readAt, now)}. The page updates by itself once the Host
            answers.
          </p>
        )}
      </AlertDescription>
    </Alert>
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
