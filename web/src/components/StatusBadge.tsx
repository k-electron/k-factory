import type * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { STATUS, STATUS_ICONS, type StatusName } from "../status";
import { LiveDot } from "./LiveDot";

/** Each colour role's quiet pair (design language 1.1): a neutral state is the grey one. */
const VARIANT = {
  Neutral: "secondary",
  Live: "live",
  Attention: "attention",
  Done: "done",
} as const;

/**
 * A state from the one set as a Badge in its role's quiet pair (ticket 836, design language
 * 2.2): its mark, then its label, or `children`, longer words for the same state ("Exited with
 * code 1").
 */
export function StatusBadge({
  state,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Badge>, "variant"> & { state: StatusName }) {
  return (
    <Badge variant={VARIANT[STATUS[state].role]} data-status={state} {...props}>
      <StatusMark state={state} />
      {children ?? STATUS[state].label}
    </Badge>
  );
}

/**
 * A state's mark alone (1.7): its icon, its dot or the Spinner. The dot rests; a Working
 * Session's ripple is the chip's and TopBar's, where it is glanced at (3.12).
 */
export function StatusMark({
  state,
  ...props
}: React.ComponentProps<"svg"> & { state: StatusName }) {
  const { mark } = STATUS[state];
  if (mark === null) return null;
  if (mark === "Spinner") return <Spinner />;
  if (mark === "filled dot" || mark === "ringed dot")
    return <LiveDot finished={mark === "ringed dot"} working={false} />;
  const Icon = STATUS_ICONS[mark];
  return <Icon aria-hidden {...props} />;
}
