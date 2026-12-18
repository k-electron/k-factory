import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { SessionAttention } from "../../../src/shared/api.ts";
import { ATTENTION_ICONS, ATTENTION_WORDS } from "../attention";
import { usePauseWhenUnseen } from "../decoration";
import { motionToken } from "../motion";
import { useShortcut } from "../useShortcut";
import { HostNotice } from "./HostNotice";

/**
 * The bar at the top of every page: a back button where there is somewhere to go back to. Its
 * notice slot floats just under it, over the content, so a notice's arrival shifts nothing
 * (design language 3.2): the page's `notice`, and the Host notice over it (ticket 171), which
 * outranks it. The slot alone says where they sit; both lie in one grid cell, so one fading out
 * as the other slides in moves neither.
 *
 * It is the one thing a page change leaves in place (ticket 189): the pages slide under it while
 * its words cross-fade. With `idea`, its title is where that Idea's name lands as its Session
 * opens.
 *
 * Its lower edge is a gradient hairline (ticket 244, design language 3.12). With `live`, a
 * Working Session's page, a light in the Live colour travels along it (ticket 354), and `turn`
 * ends the subtitle with whose turn it is, never cut. With `attention`, a Session's page ends its title with the chip's mark, Waiting or Bell (ticket 453); `lead` and
 * `mark` put the rest of the chip's face around it, its Flow's dot and its Live dot (ticket 262).
 *
 * Its arrow is Up, to the place's parent (design language 3.1), on every page: the phone's Back
 * is another thing. The title wraps onto a second line rather than being cut to a word.
 */
export function TopBar({
  title,
  subtitle,
  turn,
  onBack,
  actions,
  notice,
  idea,
  live,
  attention,
  lead,
  mark,
}: {
  title: string;
  subtitle?: string;
  /** "Working" or "Your turn" at the subtitle's end, kept whole as the rest is cut (ticket 354). */
  turn?: string | null;
  onBack?: () => void;
  actions?: ReactNode;
  notice?: ReactNode;
  /** The Idea this page is a Session of, whose chip becomes the title as the page opens. */
  idea?: string;
  /** True while this page's Session is Working: at work on a turn, needing nothing (ticket 354). */
  live?: boolean;
  /** What this page's Session needs from the Owner, marked at the title's end. */
  attention?: SessionAttention | null;
  /** Before the title: the Idea's Flow dot, as on its chip. */
  lead?: ReactNode;
  /** After the title and its attention icon: the chip's Live dot. */
  mark?: ReactNode;
}) {
  // U presses Up on a fine pointer's keyboard (ticket 186).
  const upKey = useShortcut("up", onBack);
  return (
    <header
      data-slot="topbar"
      className="decor-hairline relative flex min-h-14 shrink-0 items-center gap-2 border-b px-2 pt-[env(safe-area-inset-top)]"
    >
      {onBack ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Up"
          aria-keyshortcuts={upKey}
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1 py-1">
        <div className="flex min-w-0 items-center gap-1.5">
          {lead}
          {/* Up to two lines, then cut: a name is never cut to a word (ticket 262). */}
          <h1 className="min-w-0 font-semibold text-base leading-tight tracking-title">
            {/* Sized to its words, so an Idea's name landing here scales rather than stretches. */}
            <span data-lands-idea={idea} className="line-clamp-2 max-w-full break-words">
              {title}
            </span>
          </h1>
          {attention ? <AttentionMark attention={attention} /> : null}
          {mark}
        </div>
        {subtitle || turn ? (
          <p
            data-slot="topbar-subtitle"
            className="flex min-w-0 text-muted-foreground text-xs leading-tight"
          >
            <span className="truncate">{subtitle}</span>
            {turn ? (
              <span className="shrink-0 whitespace-pre">
                {subtitle ? " · " : ""}
                {turn}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1">{actions}</div>
      {live === undefined ? null : <HairlineLight on={live} />}
      {/* Marked for PageMain, which keeps room under what it covers (ticket 227). */}
      <div
        data-notice-slot
        className="absolute inset-x-0 top-full z-20 grid *:col-start-1 *:row-start-1"
      >
        {notice}
        <HostNotice />
      </div>
    </header>
  );
}

/**
 * The light along a running Session's hairline, the way Figma shows someone at work (ticket
 * 244). It fades in as the Session runs and out as it waits or ends, travelling on until it has
 * faded, then rests; it rests too while the page is hidden.
 */
function HairlineLight({ on }: { on: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  usePauseWhenUnseen(holder);
  // Travels while shown and through its fade out, so it never stops where it can be seen.
  const [travels, setTravels] = useState(on);
  useEffect(() => {
    if (on) {
      setTravels(true);
      return;
    }
    const rest = setTimeout(() => setTravels(false), motionToken("close").duration);
    return () => clearTimeout(rest);
  }, [on]);
  return (
    <div
      ref={holder}
      aria-hidden
      data-slot="topbar-light"
      data-on={on || undefined}
      // Over the bar's last 8 px, its hairline included, and never past it.
      className="decor-light pointer-events-none absolute inset-x-0 -bottom-px h-2 overflow-hidden"
    >
      {travels ? <div className="decor-travel absolute inset-0" /> : null}
    </div>
  );
}

/**
 * The chip's mark at the end of a Session's title (Storyboard 2's TopBar): its icon in the
 * Attention colour, named in words, and still, as marks are (design language 3.12).
 */
function AttentionMark({ attention }: { attention: SessionAttention }) {
  const Icon = ATTENTION_ICONS[attention];
  return (
    <Icon
      role="img"
      aria-hidden={false}
      aria-label={ATTENTION_WORDS[attention]}
      data-slot="topbar-attention"
      className="size-4 shrink-0 text-status-attention"
    />
  );
}
