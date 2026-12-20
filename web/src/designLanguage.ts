/**
 * What the Design page in Settings shows of `docs/design-language.md` (ticket 201): the doc's
 * section numbers and names, and the tokens each colour role and motion token is made of, by
 * name only. The page reads what each token comes to in the browser, so nothing here is a
 * value, and `test/design-specimen.test.ts` checks each name against `index.css` and the doc.
 */
import { FLOW_COLORS } from "../../src/shared/pipeline.ts";

export interface ColourRole {
  /** The role's name in design language 1.1. */
  name: string;
  /** What the role means. */
  means: string;
  /** The tokens that carry it, without their leading dashes. */
  tokens: string[];
}

const TERMINAL = [
  "cursor",
  "cursor-accent",
  "selection-background",
  ...["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"].flatMap(
    (hue) => [hue, `bright-${hue}`],
  ),
];

/** Design language 1.1: the Decor hues (ADR 0046), each a surface's colour, never a mark's. */
export const DECOR_TOKENS = ["decor-blue", "decor-cyan", "decor-pink"] as const;

/**
 * Design language 1.5: the shades (ticket 283), tonal steps of the neutral surfaces, each
 * `--shade-<name>` with its top-lit shading `shade-lit-<name>`.
 */
export const SHADE_TOKENS = ["shade-inset", "shade-band", "shade-raised"] as const;
export type ShadeToken = (typeof SHADE_TOKENS)[number];

/**
 * Design language 1.5: the elevation levels, lowest first, each `--elevation-<name>`. Only a
 * layer that floats above the page casts a shadow; the page's own surfaces sit flat (issue 835).
 */
export const ELEVATION_LEVELS = ["floating", "overlay", "dragged"] as const;
export type ElevationLevel = (typeof ELEVATION_LEVELS)[number];

/** What each level is for (design language 1.5), in the page's words. */
export const ELEVATION_USES: Record<ElevationLevel, { name: string; use: string }> = {
  floating: { name: "Floating", use: "Popovers, menus, a list to pick from" },
  overlay: { name: "Overlay", use: "Sheets and dialogs" },
  dragged: { name: "Dragged", use: "A chip in a drag" },
};

/** What each shade is for (design language 1.5). */
export const SHADE_USES: Record<ShadeToken, { name: string; use: string }> = {
  "shade-inset": { name: "Inset", use: "A well set into the page" },
  "shade-band": { name: "Band", use: "A sheet's header, a group's ground" },
  "shade-raised": { name: "Raised face", use: "What a raised surface stands on" },
};

/** Design language 1.1: colours by their job, each job with one colour. */
export const COLOUR_ROLES: ColourRole[] = [
  {
    name: "Neutral",
    means: "Surfaces, text, lines",
    tokens: [
      "background",
      "foreground",
      "card",
      "card-foreground",
      "popover",
      "popover-foreground",
      "secondary",
      "secondary-foreground",
      "muted",
      "muted-foreground",
      "border",
      "input",
      // A control's edge, one step above the border so it reads on every shade (ticket 373).
      "control-edge",
      // What a dialog dims the page with (ticket 476).
      "overlay",
      ...SHADE_TOKENS,
    ],
  },
  {
    name: "Accent",
    means: "The one primary action in a view, links, keyboard focus",
    tokens: ["primary", "primary-foreground", "ring", "link"],
  },
  {
    name: "Selected",
    means: "The current Idea, the open tab, a pressed toggle",
    tokens: ["accent", "accent-foreground"],
  },
  { name: "Live", means: "A Session that is running", tokens: ["status-live"] },
  {
    name: "Attention",
    means:
      "Needs the Owner soon: Waiting, a Missing Workspace, a meter past its first line, GitHub trouble, Not applied",
    tokens: ["status-attention", "status-attention-muted"],
  },
  {
    name: "Danger",
    means: "Work has failed, a meter past its last line, an action that destroys",
    tokens: ["status-danger", "destructive"],
  },
  {
    name: "Done",
    means: "A finished Ticket, a merged PR, a Finished Session",
    tokens: ["status-done"],
  },
  {
    name: "Flow",
    means: "Which Flow an Idea is on",
    tokens: FLOW_COLORS.map((color) => `flow-${color}`),
  },
  {
    name: "Decor",
    means: "Decoration on a surface: washes, gradients, glows, hairlines; never a mark",
    tokens: [...DECOR_TOKENS],
  },
  {
    name: "Terminal",
    means: "The TUI view's palette only",
    tokens: TERMINAL.map((name) => `terminal-${name}`),
  },
];

/** Design language 1.6: the motion tokens, each `--motion-<name>-duration` and `-easing`. */
export const MOTION_TOKENS = ["open", "close", "hover", "snap", "reveal"] as const;
export type MotionToken = (typeof MOTION_TOKENS)[number];

/**
 * The custom properties a motion token is made of. `hover` is a duration alone: Tailwind's
 * transitions take it as their default, on their own easing. `snap` also has its way out, on
 * `close`'s curve (ticket 849).
 */
export function motionProperties(token: MotionToken): string[] {
  const duration = `motion-${token}-duration`;
  if (token === "hover") return [duration];
  const both = [duration, `motion-${token}-easing`];
  return token === "snap" ? [...both, "motion-snap-out-duration"] : both;
}

/** What each motion token is for. */
export const MOTION_USES: Record<MotionToken, string> = {
  open: "Sheets, drawers and dialogs appearing",
  close: "Anything leaving",
  hover: "A control's own state: hover and press",
  snap: "Small overlays on their control: menus, selects, comboboxes, popovers",
  reveal: "Decoration rising into place: an entrance, a line drawing in",
};

export interface SpecimenSection {
  /** The doc's number, so a reader can go from the page to the doc. */
  number: string;
  /** The doc's name for it, without the principles it cites. */
  name: string;
}

/**
 * Design language 1.7's icon table as the Design page shows it, row by row: the thing, and its
 * icons by lucide name, or a status dot (tickets 201, 439).
 */
export const ICON_ROWS = [
  { thing: "Waiting / Bell", icons: ["MessageCircleQuestion", "BellRing"] },
  { thing: "Running / Finished", icons: ["filled dot", "ringed dot"] },
  { thing: "Missing Workspace", icons: ["FolderX"] },
  { thing: "Waits on an Issue", icons: ["Lock"] },
  { thing: "Not synced yet / Not applied", icons: ["CloudUpload", "TriangleAlert"] },
  {
    thing: "GitHub read / trouble / local",
    icons: ["CloudCheck", "CloudAlert", "HardDrive"],
  },
  { thing: "Host unreachable", icons: ["ServerOff"] },
  { thing: "Ticket done / open", icons: ["CircleCheck", "CircleDashed"] },
  { thing: "Carry on", icons: ["RotateCcw"] },
  { thing: "Recover / a branch", icons: ["LifeBuoy", "GitBranch"] },
  {
    thing: "PR open / merged / closed",
    icons: ["GitPullRequest", "GitMerge", "GitPullRequestClosed"],
  },
  { thing: "Opens GitHub in a new tab", icons: ["ExternalLink"] },
  { thing: "Chat view / TUI view", icons: ["MessagesSquare", "SquareTerminal"] },
  { thing: "Start Session / Close Session", icons: ["Play", "Square"] },
  { thing: "Settings / Workspace settings", icons: ["Settings", "SlidersHorizontal"] },
  { thing: "Context fill / Plan usage", icons: ["Gauge", "ChartNoAxesColumn"] },
  { thing: "Skills setup", icons: ["WandSparkles"] },
  { thing: "A folder on the Host / a git repo", icons: ["Folder", "FolderGit2"] },
  { thing: "A drag handle", icons: ["GripVertical"] },
  { thing: "A page's Sections index", icons: ["ListTree"] },
  {
    thing: "Add / Delete / Up / Close / More",
    icons: ["Plus", "Trash2", "ArrowLeft", "X", "Ellipsis"],
  },
  { thing: "Close keyboard", icons: ["KeyboardOff"] },
  { thing: "Copy / Copied", icons: ["Copy", "Check"] },
  { thing: "Suggest a Route / Stop suggesting", icons: ["Star", "StarOff"] },
] as const satisfies readonly { thing: string; icons: readonly string[] }[];

/** An icon the Design page's 1.7 table names. */
export type IconName = (typeof ICON_ROWS)[number]["icons"][number];

/** Design language sections 1 to 3, as the page heads them. */
export const SPECIMEN_SECTIONS: SpecimenSection[] = [
  { number: "1.1", name: "Colour roles" },
  { number: "1.2", name: "Type" },
  { number: "1.3", name: "Space, density and layout" },
  { number: "1.4", name: "Size" },
  { number: "1.5", name: "Shape and elevation" },
  { number: "1.6", name: "Motion" },
  { number: "1.7", name: "Icons" },
  { number: "1.8", name: "Numbers" },
  { number: "2.1", name: "Places: where content opens" },
  { number: "2.2", name: "Status and feedback" },
  { number: "2.3", name: "Choosing and acting" },
  { number: "2.4", name: "Collections and input" },
  { number: "3.1", name: "Navigation and wayfinding" },
  { number: "3.2", name: "Status and notices" },
  { number: "3.3", name: "States" },
  { number: "3.4", name: "Actions, confirmation and undo" },
  { number: "3.5", name: "Forms and saving" },
  { number: "3.6", name: "Direct manipulation and gestures" },
  { number: "3.7", name: "Agent transparency" },
  { number: "3.8", name: "Collections" },
  { number: "3.9", name: "Continuity" },
  { number: "3.10", name: "Situational feedback and page notices" },
  { number: "3.11", name: "Picking a folder on the Host" },
  { number: "3.12", name: "Decoration" },
];

/** The section numbered `number`, for its heading. */
export function specimenSection(number: string): SpecimenSection {
  const found = SPECIMEN_SECTIONS.find((section) => section.number === number);
  if (!found) throw new Error(`No design language section ${number}`);
  return found;
}

interface SpecimenPart {
  /** The doc's number for the part, the first number of each of its sections. */
  number: string;
  name: string;
}

/** Design language parts 1 to 3, which group the sections in the Design page's index. */
export const SPECIMEN_PARTS: SpecimenPart[] = [
  { number: "1", name: "Foundations" },
  { number: "2", name: "Components" },
  { number: "3", name: "Patterns" },
];
