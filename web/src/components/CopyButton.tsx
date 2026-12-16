import { Check, Copy } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Callout } from "./Callout";

/** How long the Button says Copied before it says Copy again. */
const COPIED_MS = 1500;

/** What the last tap did: put the text on the clipboard, or failed to. */
type Copying = "copied" | "failed" | undefined;

/** Two words or icons in one place, the shown one faded in over the other, so the width holds. */
function Swap({
  showsSecond,
  first,
  second,
}: {
  showsSecond: boolean;
  first: React.ReactNode;
  second: React.ReactNode;
}) {
  const fade =
    "col-start-1 row-start-1 transition-opacity duration-(--motion-open-duration) ease-(--motion-open-easing)";
  return (
    <span aria-hidden className="grid justify-items-start">
      <span className={cn(fade, showsSecond && "opacity-0")}>{first}</span>
      <span className={cn(fade, !showsSecond && "opacity-0")}>{second}</span>
    </span>
  );
}

/**
 * A ghost Button, Copy, that puts `text` on the clipboard inside the tap, as WebKit requires
 * (ticket 681). For a moment it says Copied with a tick, the words faded in place, so nothing
 * moves. If the clipboard refuses, a Callout says so (design language 3.10).
 */
export function CopyButton({
  text,
  label,
  className,
}: {
  text: string /** Its name, such as "Copy reply". */;
  label: string;
  className?: string;
}) {
  const [copying, setCopying] = React.useState<Copying>();

  React.useEffect(() => {
    if (copying !== "copied") return;
    const timer = setTimeout(() => setCopying(undefined), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copying]);

  const copy = () => {
    const written = navigator.clipboard?.writeText(text);
    if (!written) return setCopying("failed");
    written.then(
      () => setCopying("copied"),
      () => setCopying("failed"),
    );
  };

  const copied = copying === "copied";
  return (
    <Callout
      error={
        copying === "failed" ? "Couldn't copy: the browser didn't allow it." : undefined
      }
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={label}
        className={cn("h-9 text-muted-foreground pointer-coarse:h-11", className)}
        onClick={copy}
      >
        <Swap showsSecond={copied} first={<Copy />} second={<Check />} />
        <Swap showsSecond={copied} first="Copy" second="Copied" />
        <span aria-live="polite" className="sr-only">
          {copied ? "Copied" : ""}
        </span>
      </Button>
    </Callout>
  );
}
