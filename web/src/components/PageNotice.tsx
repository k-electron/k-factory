import { type ReactNode, useContext } from "react";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { HostContext } from "./hostContext";
import { usePresence } from "./presence";

/**
 * A page notice's look and motion (design language 3.2, 3.10): a flat Alert band, in the
 * attention colour unless it is an offer, or in danger's for work that failed (a failed Update,
 * ticket 176), that slides in at `open` as it arrives and only fades
 * at `close` as it goes, then leaves the page. Where it sits is its place's call: the TopBar's
 * notice slot, where it is a band the page's full width with square ends and its one border at
 * its foot, and no shadow or shade (1.5, ticket 437); or over the Reading view, set in as a box.
 *
 * One page notice shows at a time, and losing the Host outranks every other: while the Host
 * can't be reached the rest fade away, and come back once it answers. A place with notices of
 * its own says which of them is outranked, as the lowest urgency, an offer, yields to any other.
 * Notices that cross over share one grid cell, so each keeps its own height rather than
 * stretching to the other's, which would move its words as the other one goes.
 */
const VARIANT = {
  attention: "attention",
  neutral: "default",
  danger: "destructive",
} as const;

export function PageNotice<T>({
  about,
  isHostNotice = false,
  outranked = false,
  role,
  tone = "attention",
  band = true,
  className,
  children,
}: {
  /** What the notice is about, or null while it has nothing to say. */
  about: T | null;
  /** The Host notice itself, which nothing outranks. */
  isHostNotice?: boolean;
  /** Another of its place's notices is showing and wins, so this one waits. */
  outranked?: boolean;
  /**
   * `status` to announce it as it arrives, `alert` for work that failed; none where a region of
   * its own does that.
   */
  role?: "status" | "alert";
  /**
   * `neutral` for an offer, which needs nothing from the Owner soon; `danger` for work that
   * failed (design language 1.1).
   */
  tone?: "attention" | "neutral" | "danger";
  /** Edge to edge under the TopBar; false for a notice set in over a view (Waiting's). */
  band?: boolean;
  className?: string;
  /** Its icon, title and description, from what it is about, kept while it fades. */
  children: (about: T) => ReactNode;
}) {
  const hostLost = useContext(HostContext).lost;
  const yields = outranked || (hostLost && !isHostNotice);
  const { shown, leaving } = usePresence(yields ? null : about);
  if (shown === null) return null;
  return (
    <Alert
      variant={VARIANT[tone]}
      role={role}
      data-state={leaving ? "closed" : "open"}
      inert={leaving}
      className={cn(
        "self-start data-[state=closed]:animate-[motion-fade-out_var(--motion-close-duration)_var(--motion-close-easing)_forwards] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 data-[state=open]:duration-(--motion-open-duration) data-[state=open]:ease-(--motion-open-easing)",
        band ? "w-full rounded-none border-x-0 border-t-0" : "w-auto",
        // An offer's band stands on the page; an attention notice on its own wash (1.1).
        band && tone === "neutral" && "bg-background",
        className,
      )}
    >
      {children(shown)}
    </Alert>
  );
}
