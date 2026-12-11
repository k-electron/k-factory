import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  CircleCheck,
  CircleDashed,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  Ellipsis,
  Folder,
  Gauge,
  GitBranch,
  HardDrive,
  LifeBuoy,
  Lock,
  type LucideIcon,
  Play,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Square,
  SquareTerminal,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ATTENTION_ICONS } from "../attention";
import {
  COLOUR_ROLES,
  type ColourRole,
  MOTION_TOKENS,
  MOTION_USES,
  type MotionToken,
  motionProperties,
} from "../designLanguage";
import { Example, Specimen, useComputed } from "./DesignSpecimen";

/** Design language 1: the foundations, each drawn with the token or class the app uses. */
export function DesignFoundations() {
  return (
    <>
      <Specimen number="1.1">
        {COLOUR_ROLES.map((role) => (
          <Role key={role.name} role={role} />
        ))}
      </Specimen>
      <Specimen number="1.2">
        <ul className="grid gap-3">
          {TYPE.map((style) => (
            <TypeStyle key={style.name} {...style} />
          ))}
        </ul>
      </Specimen>
      <Specimen number="1.3">
        <ul className="grid gap-2">
          {SPACE.map((step) => (
            <Measure key={step.name} {...step} read={width} />
          ))}
        </ul>
        <p className="text-muted-foreground text-sm">
          One column on a phone. A coarse pointer gets touch sizes at any width.
        </p>
      </Specimen>
      <Specimen number="1.4">
        <ul className="grid gap-2">
          {SIZE.map((size) => (
            <Measure key={size.name} {...size} read={width} />
          ))}
        </ul>
      </Specimen>
      <Specimen number="1.5">
        <Example name="Radius">
          <ul className="grid grid-cols-2 gap-2">
            {RADIUS.map((radius) => (
              <Measure key={radius.name} {...radius} read={rounding} />
            ))}
          </ul>
        </Example>
        <Example name="Elevation" note="The page is flat; only what floats has a shadow.">
          <div className="grid grid-cols-2 gap-3">
            {ELEVATION.map(({ name, className }) => (
              <div
                key={name}
                className={cn("rounded-lg border bg-popover p-3 text-sm", className)}
              >
                {name}
              </div>
            ))}
          </div>
        </Example>
      </Specimen>
      <Specimen number="1.6">
        <ul className="grid gap-4">
          {MOTION_TOKENS.map((token) => (
            <Motion key={token} token={token} />
          ))}
        </ul>
        <p className="text-muted-foreground text-sm">
          Each plays only when its Button is pressed. With reduced motion, open and close
          fade at the close timing, and hover keeps its own.
        </p>
      </Specimen>
      <Specimen number="1.7">
        <ul className="grid gap-1">
          {ICONS.map(({ thing, icons }) => (
            <li key={thing} className="flex min-h-9 items-center gap-3 text-sm">
              <span className="flex w-28 shrink-0 gap-2">{icons}</span>
              {thing}
            </li>
          ))}
        </ul>
      </Specimen>
    </>
  );
}

/** A colour role: what it means, and a swatch of each of its tokens. */
function Role({ role }: { role: ColourRole }) {
  return (
    <Example name={role.name} note={role.means}>
      {role.tokens.length === 0 ? (
        <p className="text-muted-foreground text-sm">No token in the app yet.</p>
      ) : (
        <ul aria-label={role.name} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {role.tokens.map((token) => (
            <Swatch key={token} token={token} />
          ))}
        </ul>
      )}
    </Example>
  );
}

function Swatch({ token }: { token: string }) {
  const [ref, value] = useComputed<HTMLSpanElement>(
    (element) => getComputedStyle(element).backgroundColor,
  );
  return (
    <li className="flex min-w-0 items-center gap-2">
      <span
        ref={ref}
        aria-hidden
        className="size-8 shrink-0 rounded-md border"
        style={{ backgroundColor: `var(--${token})` }}
      />
      <span className="min-w-0">
        <span className="block truncate font-mono text-xs">{token}</span>
        <span className="block truncate text-muted-foreground text-xs">{value}</span>
      </span>
    </li>
  );
}

/** Design language 1.2's styles, by the classes that draw them. */
const TYPE = [
  { name: "Title", use: "The TopBar's place name", className: "text-lg font-semibold" },
  { name: "Heading", use: "A section in a page or sheet", className: "font-medium" },
  { name: "Body", use: "Text and inputs", className: "" },
  {
    name: "Secondary",
    use: "Descriptions, subtitles, row details",
    className: "text-sm text-muted-foreground",
  },
  {
    name: "Caption",
    use: "Counts, times, badges",
    className: "text-xs text-muted-foreground",
  },
  { name: "Code", use: "Paths, Prompts, the terminal", className: "font-mono text-xs" },
];

function TypeStyle({ name, use, className }: (typeof TYPE)[number]) {
  const [ref, value] = useComputed<HTMLParagraphElement>((element) => {
    const style = getComputedStyle(element);
    const family = style.fontFamily.split(",")[0]?.replaceAll('"', "");
    return `${family}, ${style.fontSize}, ${style.fontWeight}`;
  });
  return (
    <li className="grid gap-0.5">
      <p ref={ref} className={className}>
        {name}: {use}
      </p>
      <p className="text-muted-foreground text-xs">{value}</p>
    </li>
  );
}

const width = (element: HTMLElement) => getComputedStyle(element).width;
/** A radius as the browser has it; Tailwind's full radius is infinite, so it reads as full. */
const rounding = (element: HTMLElement) => {
  const radius = getComputedStyle(element).borderTopLeftRadius;
  return Number.parseFloat(radius) > element.offsetWidth ? "full" : radius;
};

/** Design language 1.3's spacing steps, as the widths they keep. */
const SPACE = [
  { name: "Inside a control", className: "h-4 w-1 bg-primary" },
  { name: "Between related items", className: "h-4 w-2 bg-primary" },
  { name: "The page's edge on a phone", className: "h-4 w-3 bg-primary" },
  { name: "The edge of a sheet", className: "h-4 w-4 bg-primary" },
  { name: "Between sections", className: "h-4 w-5 bg-primary" },
];

/** Design language 1.4's sizes, by pointer: what this Device gets. */
const SIZE = [
  {
    name: "Target: every control the Owner taps",
    className: "size-9 rounded-md border bg-muted pointer-coarse:size-11",
  },
  {
    name: "Dense: inside a row that is a target",
    className: "size-7 rounded-md border bg-muted pointer-coarse:size-8",
  },
  { name: "Minimum: the floor", className: "size-6 rounded-md border bg-muted" },
];

/** Design language 1.5's radii, as the app's radius token sets them. */
const RADIUS = [
  { name: "Inside controls", className: "size-10 rounded-sm border-2 border-primary" },
  { name: "Controls and chips", className: "size-10 rounded-md border-2 border-primary" },
  {
    name: "Cards, notices, sheets",
    className: "size-10 rounded-lg border-2 border-primary",
  },
  {
    name: "Dots, pills, counts",
    className: "size-10 rounded-full border-2 border-primary",
  },
];

const ELEVATION = [
  { name: "The page", className: "bg-background" },
  { name: "A popover or menu", className: "shadow-md" },
  { name: "A sheet or dialog", className: "shadow-lg" },
];

/** A thing drawn with its class, named, with what the browser makes of it. */
function Measure({
  name,
  className,
  read,
}: {
  name: string;
  className: string;
  read: (element: HTMLElement) => string;
}) {
  const [ref, value] = useComputed<HTMLDivElement>(read);
  return (
    <li className="flex items-center gap-3 text-sm">
      <div ref={ref} aria-hidden className={cn("shrink-0", className)} />
      <span>
        {name} <span className="text-muted-foreground tabular-nums">{value}</span>
      </span>
    </li>
  );
}

/** A duration as the browser reports it, in milliseconds. */
function milliseconds(duration: string): number {
  const value = Number.parseFloat(duration);
  return duration.trim().endsWith("ms") ? value : value * 1000;
}

/**
 * A motion token, its timing as the browser has it now, and a sample that its Button plays
 * with that token and nothing else. Open and close move the sample within its own slot, so
 * nothing around it shifts; hover changes its colour in place.
 */
function Motion({ token }: { token: MotionToken }) {
  const [sample, timing] = useComputed<HTMLDivElement>((element) => {
    const style = getComputedStyle(element);
    return motionProperties(token)
      .map((property) => style.getPropertyValue(`--${property}`).trim())
      .join(", ");
  });
  const [pressed, setPressed] = useState(false);
  const played = useRef<Animation>(undefined);
  const play = () => {
    const element = sample.current;
    if (!element) return;
    if (token === "hover") {
      setPressed((was) => !was);
      return;
    }
    const style = getComputedStyle(element);
    const [duration = "", easing = ""] = motionProperties(token).map((property) =>
      style.getPropertyValue(`--${property}`).trim(),
    );
    // Reduced motion fades in place (design language 1.6, rule 8).
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shown: Keyframe = still ? { opacity: 1 } : { opacity: 1, transform: "none" };
    const gone: Keyframe = still
      ? { opacity: 0 }
      : { opacity: 0, transform: "translateY(100%)" };
    played.current?.cancel();
    played.current = element.animate(token === "open" ? [gone, shown] : [shown, gone], {
      duration: milliseconds(duration),
      easing,
      // What closed stays gone until it plays again.
      fill: token === "close" ? "forwards" : "none",
    });
  };
  return (
    <li className="grid gap-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-medium font-mono">{token}</p>
          <p className="text-muted-foreground">{MOTION_USES[token]}</p>
          <p className="text-muted-foreground text-xs tabular-nums">{timing}</p>
        </div>
        <Button
          variant="outline"
          className="shrink-0 pointer-coarse:h-11"
          aria-pressed={token === "hover" ? pressed : undefined}
          onClick={play}
        >
          Play {token}
        </Button>
      </div>
      <Slot>
        <div
          ref={sample}
          data-slot={`motion-${token}`}
          data-pressed={pressed || undefined}
          className={cn(
            "absolute inset-1 rounded-md",
            token === "hover"
              ? "bg-muted transition-[background-color] duration-(--motion-hover-duration) data-pressed:bg-primary"
              : "bg-primary",
          )}
        />
      </Slot>
    </li>
  );
}

/** The fixed space a motion sample plays in. */
function Slot({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="relative h-10 overflow-hidden rounded-lg border border-dashed"
    >
      {children}
    </div>
  );
}

const icon = (Icon: LucideIcon) => <Icon aria-hidden className="size-4" />;
const WaitingIcon = ATTENTION_ICONS.waiting;
const BellIcon = ATTENTION_ICONS.bell;

/** Design language 1.7: one icon for one thing. */
const ICONS: { thing: string; icons: ReactNode }[] = [
  {
    thing: "Waiting / Bell",
    icons: (
      <>
        {icon(WaitingIcon)}
        {icon(BellIcon)}
      </>
    ),
  },
  {
    thing: "Running / Finished",
    icons: (
      <>
        <span className="m-1 size-2 rounded-full bg-status-live" />
        <span className="m-1 size-2 rounded-full ring-2 ring-status-live" />
      </>
    ),
  },
  { thing: "Waits on an Issue", icons: icon(Lock) },
  {
    thing: "Not synced yet / Not applied",
    icons: (
      <>
        {icon(CloudUpload)}
        {icon(TriangleAlert)}
      </>
    ),
  },
  {
    thing: "GitHub read / trouble / local",
    icons: (
      <>
        {icon(CloudCheck)}
        {icon(CloudAlert)}
        {icon(HardDrive)}
      </>
    ),
  },
  {
    thing: "Ticket done / open",
    icons: (
      <>
        {icon(CircleCheck)}
        {icon(CircleDashed)}
      </>
    ),
  },
  { thing: "Carry on", icons: icon(RotateCcw) },
  { thing: "A folder on the Host", icons: icon(Folder) },
  {
    thing: "Recover / Save to a branch",
    icons: (
      <>
        {icon(LifeBuoy)}
        {icon(GitBranch)}
      </>
    ),
  },
  {
    thing: "Terminal view / Reading view",
    icons: (
      <>
        {icon(SquareTerminal)}
        {icon(BookOpen)}
      </>
    ),
  },
  {
    thing: "Start Session / Close Session",
    icons: (
      <>
        {icon(Play)}
        {icon(Square)}
      </>
    ),
  },
  {
    thing: "Settings / Workspace settings",
    icons: (
      <>
        {icon(Settings)}
        {icon(SlidersHorizontal)}
      </>
    ),
  },
  {
    thing: "Context fill / Plan usage",
    icons: (
      <>
        {icon(Gauge)}
        {icon(ChartNoAxesColumn)}
      </>
    ),
  },
  {
    thing: "Add / Delete / Up / Close / More",
    icons: (
      <>
        {icon(Plus)}
        {icon(Trash2)}
        {icon(ArrowLeft)}
        {icon(X)}
        {icon(Ellipsis)}
      </>
    ),
  },
];
