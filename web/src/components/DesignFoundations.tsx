import {
  ArrowLeft,
  ChartNoAxesColumn,
  Check,
  CircleCheck,
  CircleDashed,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  Copy,
  Ellipsis,
  ExternalLink,
  Folder,
  FolderGit2,
  Gauge,
  GitBranch,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GripVertical,
  HardDrive,
  KeyboardOff,
  LifeBuoy,
  ListTree,
  Lock,
  type LucideIcon,
  MessagesSquare,
  Play,
  Plus,
  RotateCcw,
  ServerOff,
  Settings,
  SlidersHorizontal,
  Square,
  SquareTerminal,
  Star,
  StarOff,
  Trash2,
  TriangleAlert,
  WandSparkles,
  X,
} from "lucide-react";
import { type CSSProperties, Fragment, type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { stagger, useFirstDraw, usePauseWhenUnseen } from "../decoration";
import {
  COLOUR_ROLES,
  type ColourRole,
  DECOR_TOKENS,
  ELEVATION_LEVELS,
  ELEVATION_USES,
  type ElevationLevel,
  ICON_ROWS,
  type IconName,
  MOTION_TOKENS,
  MOTION_USES,
  type MotionToken,
  motionProperties,
  SHADE_TOKENS,
  SHADE_USES,
  type ShadeToken,
} from "../designLanguage";
import { cssTimeInMs, reducedMotion } from "../motion";
import { STATUS_ICONS } from "../status";
import { ButtonCard, ButtonCardTrigger } from "./ButtonCard";
import { Example, Specimen, useComputed } from "./DesignSpecimen";
import { Figure } from "./Figure";
import { GroupLabel } from "./GroupLabel";
import { StopCount } from "./MetroLine";

/** Design language 1: the foundations, each drawn with the token or class the app uses. */
export function DesignFoundations() {
  return (
    <>
      <Specimen number="1.1">
        {COLOUR_ROLES.map((role) => (
          <Role key={role.name} role={role} />
        ))}
        <Washes />
      </Specimen>
      <Specimen number="1.2">
        <ul className="flex flex-col gap-3">
          {TYPE.map((style) => (
            <TypeStyle key={style.name} {...style} />
          ))}
        </ul>
      </Specimen>
      <Specimen number="1.3">
        <ul className="flex flex-col gap-2">
          {SPACE.map((step) => (
            <Measure key={step.name} {...step} read={width} />
          ))}
        </ul>
        <p className="text-muted-foreground text-sm">
          One column on a phone. A coarse pointer gets touch sizes at any width.
        </p>
      </Specimen>
      <Specimen number="1.4">
        <ul className="flex flex-col gap-2">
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
        <Example
          name="Elevation and shades"
          note="How far a surface stands above the page, and the tones it stands in. Neither ever means status, selection or focus."
        >
          {/* biome-ignore lint/a11y/useSemanticElements: a picture of surfaces, not a form; a <fieldset> brings form semantics and styling */}
          <div
            role="group"
            aria-label="Elevation and shades"
            className="grid grid-cols-2 gap-2"
          >
            <Depth scheme="light" />
            <Depth scheme="dark" />
          </div>
        </Example>
        <Example
          name="Group in a sheet"
          note="On GitHub or a Session row stands flat on the band, one step inside the sheet's corner: sheet-group, its name a GroupLabel with its count."
        >
          <div className="sheet-group grid gap-1">
            <GroupLabel count="1 of 3 done">Tickets</GroupLabel>
            <p className="text-sm">A group stands flat on its sheet's ground</p>
          </div>
        </Example>
        <Example
          name="Glow"
          note="Coloured light on a surface, not elevation: a blurred layer that only fades."
        >
          <div className="rounded-xl border bg-card p-3 text-sm">
            <span aria-hidden data-on className="decor-glow" />A glow in Decor blue
          </div>
        </Example>
        <Example
          name="Lift and press"
          note="With a mouse it lifts and its glow fades in; under a finger it presses a pixel down."
        >
          <ButtonCard className="decor-lift decor-press gap-1">
            <span aria-hidden className="decor-glow" />
            <div>
              <ButtonCardTrigger className="font-medium">
                A card to open
              </ButtonCardTrigger>
              <p className="text-muted-foreground text-sm">Hover it, or press it</p>
            </div>
          </ButtonCard>
        </Example>
      </Specimen>
      <Specimen number="1.6">
        <ul className="flex flex-col gap-4">
          {MOTION_TOKENS.map((token) => (
            <Motion key={token} token={token} />
          ))}
        </ul>
        <p className="text-muted-foreground text-sm">
          Each plays only when its Button is pressed. With reduced motion, open, close and
          reveal fade at the close timing, and hover and snap keep their own.
        </p>
        <Example
          name="Stagger"
          note="On a page's first draw only: a step apart, six steps at most, in place before the Owner could tap."
        >
          <StaggeredList />
        </Example>
        <Example
          name="Ambient loop"
          note="A running Session's dot ripples. It rests while the page is hidden or it is off-screen, and stands still with reduced motion."
        >
          <Ripple />
        </Example>
      </Specimen>
      <Specimen number="1.7">
        <ul className="flex flex-col gap-1">
          {ICON_ROWS.map(({ thing, icons }) => (
            <li key={thing} className="flex min-h-9 items-center gap-3 text-sm">
              <span className="flex w-28 shrink-0 gap-2">
                {icons.map((name) => (
                  <Fragment key={name}>{ICON_OF[name]}</Fragment>
                ))}
              </span>
              {thing}
            </li>
          ))}
        </ul>
      </Specimen>
      <Specimen number="1.8">
        <Example
          name="Figure"
          note="A reading with a denominator or a unit: data, in the code font, its value strong and the rest muted. Every figure is tabular, so a number keeps its width as it changes."
        >
          <ul className="grid gap-1 text-sm">
            <li>
              <Figure value="3" rest="of 5 done" />
            </li>
            <li>
              <Figure value="84K" rest="of 200K tokens" />
            </li>
            <li>
              <Figure unit="5h" value="62%" />
            </li>
          </ul>
        </Example>
        <Example
          name="A count in words"
          note="Beside a heading or a name it is muted whole; inside a sentence it takes the sentence's colour, in the text face."
        >
          <ul className="grid gap-1 text-sm">
            <li className="flex items-center gap-2">
              <span className="font-medium">Grill</span>
              <StopCount count={3} />
            </li>
            <li>3 in the Idea queue</li>
          </ul>
        </Example>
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
        <span className="block truncate font-mono text-code">{token}</span>
        <span className="block truncate text-muted-foreground text-xs">{value}</span>
      </span>
    </li>
  );
}

/** Design language 1.1: a wash in each Decor hue at the wash alpha, with text over it. */
function Washes() {
  const [ref, alpha] = useComputed<HTMLUListElement>((element) =>
    getComputedStyle(element).getPropertyValue("--decor-wash-alpha").trim(),
  );
  return (
    <Example
      name="Wash"
      note="A Decor hue on a surface, at most at the wash alpha, so text over it still reads."
    >
      <ul ref={ref} aria-label="Washes" className="grid gap-2 sm:grid-cols-3">
        {DECOR_TOKENS.map((token) => (
          <li
            key={token}
            className="decor-wash flex flex-col gap-0.5 rounded-lg border p-3"
            style={{ "--decor-wash-colour": `var(--${token})` } as CSSProperties}
          >
            <p className="text-sm">Text over {token}</p>
            <p className="text-muted-foreground text-sm">Muted, at {alpha}</p>
          </li>
        ))}
      </ul>
    </Example>
  );
}

/** Design language 1.2's styles, by the classes that draw them. */
const TYPE = [
  {
    name: "Display",
    use: "An empty state's title",
    className: "text-display",
  },
  {
    name: "Title",
    use: "The TopBar's place name",
    className: "text-title",
  },
  {
    name: "Heading",
    use: "A section in a page",
    className: "text-heading",
  },
  {
    name: "Label",
    use: "A group in a sheet or card, in capitals",
    className: "text-label uppercase text-muted-foreground",
  },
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
  {
    name: "Code",
    use: "Paths, Prompts, the TUI view",
    className: "font-mono text-code",
  },
];

function TypeStyle({ name, use, className }: (typeof TYPE)[number]) {
  const [ref, value] = useComputed<HTMLParagraphElement>((element) => {
    const style = getComputedStyle(element);
    const family = style.fontFamily.split(",")[0]?.replaceAll('"', "");
    const tracking = style.letterSpacing === "normal" ? "" : `, ${style.letterSpacing}`;
    return `${family}, ${style.fontSize}, ${style.fontWeight}${tracking}`;
  });
  return (
    <li className="flex flex-col gap-0.5">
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
  { name: "Inside a card, at this screen's step", className: "h-4 w-card bg-primary" },
  {
    name: "Between cards in a grid, at this screen's step",
    className: "h-4 w-grid bg-primary",
  },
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
  {
    name: "Controls, chips, rows",
    className: "size-10 rounded-md border-2 border-primary",
  },
  {
    name: "Notices, groups, menus",
    className: "size-10 rounded-lg border-2 border-primary",
  },
  {
    name: "Cards, dialogs, sheets",
    className: "size-10 rounded-xl border-2 border-primary",
  },
  {
    name: "Dots, pills, counts",
    className: "size-10 rounded-full border-2 border-primary",
  },
];

/** Design language 1.5's levels, each on the raised face a floating layer stands on. */
const LEVEL_CLASSES: Record<ElevationLevel, string> = {
  floating: "bg-shade-raised shadow-floating",
  overlay: "bg-shade-raised shadow-overlay",
  dragged: "bg-shade-raised shadow-dragged",
};

/** Design language 1.5's shades, flat and with their top-lit shading. */
const SHADE_CLASSES: Record<ShadeToken, [string, string]> = {
  "shade-inset": ["bg-shade-inset", "shade-lit shade-lit-inset"],
  "shade-band": ["bg-shade-band", "shade-lit shade-lit-band"],
  "shade-raised": ["bg-shade-raised", "shade-lit shade-lit-raised"],
};

const SCHEME_NAMES = { light: "Light", dark: "Dark" } as const;

/**
 * Ticket 283: every level and shade in one Appearance, with words and a status marker on each
 * so they can be seen to read. Only floating layers cast a shadow (issue 835).
 */
function Depth({ scheme }: { scheme: keyof typeof SCHEME_NAMES }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: one Appearance's surfaces, not a form; a <fieldset> brings form semantics and styling
    <div
      role="group"
      aria-label={SCHEME_NAMES[scheme]}
      className={cn(
        scheme,
        "grid min-w-0 content-start gap-3 overflow-hidden rounded-xl border bg-background p-3 text-foreground",
      )}
    >
      <p className="font-medium text-sm">{SCHEME_NAMES[scheme]}</p>
      <ul aria-label="Elevation" className="flex flex-col gap-4">
        {ELEVATION_LEVELS.map((level) => (
          <Surface
            key={level}
            className={LEVEL_CLASSES[level]}
            {...ELEVATION_USES[level]}
          />
        ))}
      </ul>
      <ul aria-label="Shades" className="flex flex-col gap-2">
        {SHADE_TOKENS.flatMap((token) => {
          const [flat, lit] = SHADE_CLASSES[token];
          const { name, use } = SHADE_USES[token];
          return [
            <Surface key={token} className={flat} name={name} use={use} />,
            <Surface
              key={`${token}-lit`}
              className={lit}
              name={name}
              use="Lit from the top"
            />,
          ];
        })}
      </ul>
    </div>
  );
}

/** One level or shade: its name, what it is for, and a status marker over it. */
function Surface({
  className,
  name,
  use,
}: {
  className: string;
  name: string;
  use: string;
}) {
  return (
    <li className={cn("flex flex-col gap-0.5 rounded-lg border p-2", className)}>
      <p className="font-medium text-sm">{name}</p>
      <p className="text-muted-foreground text-xs">{use}</p>
      <div className="flex items-center gap-1 text-muted-foreground text-xs">
        <span data-marker aria-hidden className="size-2 rounded-full bg-status-live" />
        Running
      </div>
    </li>
  );
}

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
        {name} <span className="text-muted-foreground">{value}</span>
      </span>
    </li>
  );
}

/**
 * A motion token, its timing as the browser has it now, and a sample that its Button plays
 * with that token and nothing else. Open, close and snap move the sample within its own slot, so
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
  // Reveal plays the class decoration uses, drawing its sample anew each time.
  const [revealed, setRevealed] = useState(0);
  const played = useRef<Animation>(undefined);
  const play = () => {
    const element = sample.current;
    if (!element) return;
    if (token === "hover") {
      setPressed((was) => !was);
      return;
    }
    if (token === "reveal") {
      setRevealed((times) => times + 1);
      return;
    }
    const style = getComputedStyle(element);
    const [duration = "", easing = ""] = motionProperties(token).map((property) =>
      style.getPropertyValue(`--${property}`).trim(),
    );
    // Reduced motion fades in place (design language 1.6, rule 8).
    const still = reducedMotion();
    const shown: Keyframe = still ? { opacity: 1 } : { opacity: 1, transform: "none" };
    // A small overlay zooms from 95% (ticket 849); what opens or closes slides.
    const gone: Keyframe = still
      ? { opacity: 0 }
      : { opacity: 0, transform: token === "snap" ? "scale(0.95)" : "translateY(100%)" };
    played.current?.cancel();
    played.current = element.animate(token === "close" ? [shown, gone] : [gone, shown], {
      duration: cssTimeInMs(duration),
      easing,
      // What closed stays gone until it plays again.
      fill: token === "close" ? "forwards" : "none",
    });
  };
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="font-medium font-mono text-code">{token}</p>
          <p className="text-muted-foreground">{MOTION_USES[token]}</p>
          <p className="text-muted-foreground text-xs">{timing}</p>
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
          key={revealed}
          ref={sample}
          data-slot={`motion-${token}`}
          data-pressed={pressed || undefined}
          className={cn(
            "absolute inset-1 rounded-md",
            token === "hover"
              ? "bg-muted transition-[background-color] duration-(--motion-hover-duration) data-pressed:bg-primary"
              : "bg-primary",
            revealed > 0 && "decor-rise",
          )}
        />
      </Slot>
    </li>
  );
}

const STAGGERED = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh"];

/**
 * Design language 1.6: a list that rises in on the page's first draw, a step apart, the seventh
 * with the sixth. Light and Dark draw the page again with new state, and it stays put.
 */
function StaggeredList() {
  const firstDraw = useFirstDraw();
  return (
    <ul aria-label="Staggered list" className="flex flex-col gap-2">
      {STAGGERED.map((name, index) => (
        <li
          key={name}
          data-slot="stagger-item"
          className={cn("rounded-md border px-3 py-2 text-sm", firstDraw && "decor-rise")}
          style={stagger(index)}
        >
          {name}
        </li>
      ))}
    </ul>
  );
}

/** Design language 1.6: the one ambient loop on this page, a running Session's ripple. */
function Ripple() {
  const dot = useRef<HTMLSpanElement>(null);
  usePauseWhenUnseen(dot);
  return (
    <p className="flex items-center gap-3 text-sm">
      <span
        ref={dot}
        aria-hidden
        data-slot="ripple"
        className="decor-ripple m-1 size-2 rounded-full bg-status-live"
      />
      Running
    </p>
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

/**
 * Each icon the 1.7 table names, drawn as the app draws it: Waiting and Bell from the app's own
 * attention icons, a Session's state as its dot.
 */
const ICON_OF: Record<IconName, ReactNode> = {
  MessageCircleQuestion: icon(STATUS_ICONS.MessageCircleQuestion),
  BellRing: icon(STATUS_ICONS.BellRing),
  "filled dot": <span className="m-1 size-2 rounded-full bg-status-live" />,
  "ringed dot": <span className="m-1 size-2 rounded-full ring-2 ring-status-done" />,
  FolderX: icon(STATUS_ICONS.FolderX),
  Lock: icon(Lock),
  CloudUpload: icon(CloudUpload),
  TriangleAlert: icon(TriangleAlert),
  CloudCheck: icon(CloudCheck),
  CloudAlert: icon(CloudAlert),
  HardDrive: icon(HardDrive),
  ServerOff: icon(ServerOff),
  CircleCheck: icon(CircleCheck),
  CircleDashed: icon(CircleDashed),
  RotateCcw: icon(RotateCcw),
  Folder: icon(Folder),
  LifeBuoy: icon(LifeBuoy),
  GitBranch: icon(GitBranch),
  GitPullRequest: icon(GitPullRequest),
  GitMerge: icon(GitMerge),
  GitPullRequestClosed: icon(GitPullRequestClosed),
  ExternalLink: icon(ExternalLink),
  SquareTerminal: icon(SquareTerminal),
  MessagesSquare: icon(MessagesSquare),
  Play: icon(Play),
  Square: icon(Square),
  Settings: icon(Settings),
  SlidersHorizontal: icon(SlidersHorizontal),
  Gauge: icon(Gauge),
  ChartNoAxesColumn: icon(ChartNoAxesColumn),
  WandSparkles: icon(WandSparkles),
  FolderGit2: icon(FolderGit2),
  GripVertical: icon(GripVertical),
  ListTree: icon(ListTree),
  Plus: icon(Plus),
  Trash2: icon(Trash2),
  ArrowLeft: icon(ArrowLeft),
  X: icon(X),
  Ellipsis: icon(Ellipsis),
  KeyboardOff: icon(KeyboardOff),
  Copy: icon(Copy),
  Check: icon(Check),
  Star: icon(Star),
  StarOff: icon(StarOff),
};
