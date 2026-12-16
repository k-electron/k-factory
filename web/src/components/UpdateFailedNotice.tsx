import { CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api, type UpdateRecord } from "../api";
import { useRead } from "../hooks";
import { navigate } from "../route";
import { PageNotice } from "./PageNotice";

type Failed = Extract<UpdateRecord, { outcome: "failed" }>;

/** The history entry's mark that brings Settings to its Version (ticket 176). */
export const TO_VERSION = { section: "version" } as const;

/**
 * The Host's last Update when it failed, or null (ticket 176). It asks again when the page comes
 * back into view, since a phone may keep Home open across the hourly Update. A version that
 * can't be read says nothing here: that is Settings' to say.
 */
export function useFailedUpdate(): Failed | null {
  const [failed, setFailed] = useState<Failed | null>(null);
  // Each time the page comes back into view is a new read.
  const [looks, setLooks] = useState(0);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible") setLooks((n) => n + 1);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  useRead(
    () => api.version(),
    ({ lastUpdate }) => setFailed(lastUpdate?.outcome === "failed" ? lastUpdate : null),
    () => {},
    [looks],
  );
  return failed;
}

/**
 * Home's notice for a failed Update (design language 3.2, Storyboard 17 step 1): in the danger
 * colour, as an alert, since an Update is work that failed; its reason's first line, and See the
 * Update, which opens Settings at the Version. It stays until a good Update.
 */
export function UpdateFailedNotice({ failed }: { failed: Failed | null }) {
  return (
    <PageNotice about={failed} role="alert" tone="danger">
      {(about) => (
        <>
          <CircleAlert />
          <AlertTitle>The last Update failed</AlertTitle>
          <AlertDescription>
            <p className="break-words">{about.reason.split("\n")[0]}</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-1 h-9 pointer-coarse:h-11"
              onClick={() => navigate({ page: "settings", tab: "k-factory" }, TO_VERSION)}
            >
              See the Update
            </Button>
          </AlertDescription>
        </>
      )}
    </PageNotice>
  );
}
