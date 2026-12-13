import { Ellipsis } from "lucide-react";
import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { needsYouWords } from "../attention";
import { pressHandlers } from "../decoration";
import { type FlowTabLine, flowTabs } from "../flowTabs";
import { swallowNextClick } from "../menuClick";
import { type BoardLine, lineKey } from "../metro";
import { FlowDot } from "./FlowDot";
import { StopCount } from "./MetroLine";
import { NeedsYouWords } from "./NeedsYou";

/** More's width before it is first drawn: an icon Button at the coarse pointer's target size. */
const MORE_GUESS = 48;

/**
 * A phone's Flow tabs (ticket 499, Storyboard 1 step 2): only the Flows with work and the
 * one shown have tabs, in the board's order, as many as fit the width; every other Flow is a row
 * under More, a DropdownMenu opened by an `Ellipsis` icon Button (design language 1.7) beside the
 * tab list (a tablist holds only tabs). Each tab and row shows its Flow's dot, name and Idea
 * count, and what needs the Owner in words (ticket 452).
 * When a Flow under More needs the Owner, More says so in words beside its icon (ticket 535).
 * Picking a row shows its line as picking a tab does. The row never scrolls sideways: it
 * measures its tabs and keeps those that fit (`flowTabs`). More keeps the row's end, so a tab
 * that comes at the end of the row moves nothing (design language 1.6).
 */
export function FlowTabs({
  lines,
  shown,
  onPick,
  tabLine,
}: {
  lines: readonly BoardLine[];
  shown: string;
  onPick: (key: string) => void;
  /** A line's Idea count and what needs the Owner on it. */
  tabLine: (line: BoardLine) => FlowTabLine;
}) {
  const row = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const widths = useRef(new Map<string, number>());
  const [room, setRoom] = useState(Number.POSITIVE_INFINITY);
  const [moreWidth, setMoreWidth] = useState(MORE_GUESS);
  const [, measured] = useReducer((count: number) => count + 1, 0);
  const byKey = new Map(lines.map((line) => [lineKey(line), line]));
  const fit = flowTabs({
    lines: lines.map(tabLine),
    shown,
    widths: widths.current,
    room,
    moreWidth,
  });
  // What needs the Owner on the Flows under More, said on More itself (ticket 535).
  const moreWords = needsYouWords(fit.moreNeeds);

  // Measures what is drawn, before it is painted, so a tab that doesn't fit never shows; each
  // width carries the gap after it. It settles once nothing it measures changes.
  useLayoutEffect(() => {
    const gap = list.current
      ? Number.parseFloat(getComputedStyle(list.current).columnGap)
      : 0;
    let changed = false;
    for (const tab of list.current?.querySelectorAll<HTMLElement>("[data-flow-tab]") ??
      []) {
      const width = Math.ceil(tab.getBoundingClientRect().width) + (gap || 0);
      if (widths.current.get(tab.dataset.flowTab ?? "") === width) continue;
      widths.current.set(tab.dataset.flowTab ?? "", width);
      changed = true;
    }
    if (moreButton.current) {
      const width =
        Math.ceil(moreButton.current.getBoundingClientRect().width) + (gap || 0);
      if (width !== moreWidth) setMoreWidth(width);
    }
    if (row.current && row.current.clientWidth !== room) setRoom(row.current.clientWidth);
    if (changed) measured();
  });
  useEffect(() => {
    const root = row.current;
    if (!root) return;
    const observer = new ResizeObserver(() => setRoom(root.clientWidth));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const lineName = (line: BoardLine) => {
    const { active, needs } = tabLine(line);
    return (
      <>
        <FlowDot color={line.color} />
        {line.name}
        <StopCount count={active} />
        <NeedsYouWords needs={needs} />
      </>
    );
  };

  return (
    <div ref={row} className="flex w-full min-w-0 items-center gap-1">
      <TabsList
        ref={list}
        aria-label="Flows"
        variant="line"
        className="relative h-auto min-w-0 justify-start overflow-hidden"
      >
        {fit.tabs.map((key) => {
          const line = byKey.get(key);
          if (!line) return null;
          return (
            <TabsTrigger
              key={key}
              value={key}
              data-flow-tab={key}
              style={{ "--tab-colour": lineColour(line) } as CSSProperties}
              // Tight, so a phone fits three Flows with work beside More. Each tab's own
              // underline, in its Flow's colour, cross-fades under reduced motion; otherwise the
              // one underline below glides between them. It sits 1 px under its tab, inside the
              // bar, which clips what hangs below.
              className="flex-none gap-1 px-1 group-data-[orientation=horizontal]/tabs:after:bottom-[-3px] after:bg-(--tab-colour) motion-safe:after:hidden motion-reduce:after:duration-(--motion-close-duration)"
            >
              {lineName(line)}
            </TabsTrigger>
          );
        })}
        <TabUnderline list={list} colour={lineColour(byKey.get(shown))} />
      </TabsList>
      {fit.more.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={moreButton}
              variant="ghost"
              size={moreWords.length > 0 ? "default" : "icon"}
              aria-label={["More Flows", ...moreWords].join(", ")}
              className={cn(
                "decor-press ml-auto flex-none text-foreground/60 dark:text-muted-foreground",
                moreWords.length > 0
                  ? "gap-1.5 px-2 pointer-coarse:min-h-11"
                  : "pointer-coarse:size-11",
              )}
              {...pressHandlers}
            >
              <NeedsYouWords needs={fit.moreNeeds} />
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          {/* A tap outside only closes it and presses nothing under it, as the Session's More. */}
          <DropdownMenuContent align="end" onPointerDownOutside={swallowNextClick}>
            {fit.more.map((key) => {
              const line = byKey.get(key);
              if (!line) return null;
              return (
                <DropdownMenuItem
                  key={key}
                  className="pointer-coarse:min-h-11"
                  onSelect={() => onPick(key)}
                >
                  {lineName(line)}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

/** A line's colour for its tab's underline: its Flow's, or the text's for the Stages on no Flow. */
function lineColour(line: BoardLine | undefined): string {
  return line?.color ? `var(--flow-${line.color})` : "var(--foreground)";
}

/** The underline's drawn width, scaled to the tab's: a transform, so it slides without layout. */
const UNDERLINE_WIDTH = 100;

/**
 * The selected Flow tab's underline (Primer's underline nav, ticket 241): one bar in the shown
 * Flow's colour that slides and stretches to the tab the Owner picks by transform, at `open`,
 * and follows its tab if the tab's width changes. Under reduced motion it gives way to each
 * tab's own underline, which cross-fades.
 */
function TabUnderline({
  list,
  colour,
}: {
  list: RefObject<HTMLDivElement | null>;
  colour: string;
}) {
  const [place, setPlace] = useState<{ x: number; y: number; width: number }>();
  const placed = place !== undefined;
  // It slides only once its first place is drawn, so it never slides in from the corner.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!placed || ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [placed, ready]);
  const measure = useCallback(() => {
    const tab = list.current?.querySelector<HTMLElement>(
      '[role="tab"][data-state="active"]',
    );
    if (!tab) return;
    // Where each tab's own underline sits: 2 px tall, 1 px below the tab, inside the bar,
    // which clips anything hanging below its edge.
    const next = {
      x: tab.offsetLeft,
      y: tab.offsetTop + tab.offsetHeight + 1,
      width: tab.offsetWidth,
    };
    setPlace((now) =>
      now && now.x === next.x && now.y === next.y && now.width === next.width
        ? now
        : next,
    );
  }, [list]);
  // Measured again after every draw: a tab that comes or goes moves the shown one.
  useLayoutEffect(measure);
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    for (const tab of root.querySelectorAll('[role="tab"]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [list, measure]);
  return (
    <span
      aria-hidden
      data-slot="tab-underline"
      className={cn(
        "pointer-events-none absolute top-0 left-0 h-0.5 origin-left motion-reduce:hidden",
        // It takes its first place where it is, then slides from tab to tab.
        ready &&
          "transition-[transform,background-color] duration-(--motion-open-duration) ease-(--motion-open-easing)",
      )}
      style={{
        width: UNDERLINE_WIDTH,
        backgroundColor: colour,
        visibility: placed ? undefined : "hidden",
        transform: place
          ? `translate(${place.x}px, ${place.y}px) scaleX(${place.width / UNDERLINE_WIDTH})`
          : undefined,
      }}
    />
  );
}
