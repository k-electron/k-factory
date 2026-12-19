import { XIcon } from "lucide-react";
import * as React from "react";
import { flushSync } from "react-dom";
import { ComboboxContainer } from "@/components/ui/combobox";
import { DialogContent } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../hooks";
import { motionToken, reducedMotion } from "../motion";

/** Whether the sheet around a part is a phone's Drawer rather than a wider screen's Sheet. */
const IsDrawer = React.createContext(false);

/**
 * Whether the phone's sheet has finished sliding up and rests open (issue 540). It drops its
 * transform and its layer only then: index.css explains why it carries neither at rest.
 */
const Rested = React.createContext(false);

/** Where the phone's sheet puts its popup, so the sheet can tell when its slide has arrived. */
const PopupRef = React.createContext<React.RefObject<HTMLDivElement | null> | null>(null);

/**
 * Calls `arrived` once `popup` has slid all the way up: at once when it is already there, else
 * when its slide ends. Base UI says the open has finished once the popup lists no running
 * animation, and WebKit on a busy phone can list none in the frames just after the sheet appears,
 * so the sheet would rest mid-slide and jump (issue 683). Returns a way to stop waiting.
 */
function whenArrived(popup: HTMLElement | null, arrived: () => void): () => void {
  const transform = popup ? getComputedStyle(popup).transform : "none";
  const at = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
  if (!popup || Math.abs(at) < 0.5) {
    arrived();
    return () => {};
  }
  const ended = (event: TransitionEvent) => {
    if (event.target !== popup || event.propertyName !== "transform") return;
    stop();
    // At once, as Base UI's own finish is, so no frame falls between the slide and the rest.
    flushSync(arrived);
  };
  const stop = () => {
    popup.removeEventListener("transitionend", ended);
    popup.removeEventListener("transitioncancel", ended);
  };
  popup.addEventListener("transitionend", ended);
  popup.addEventListener("transitioncancel", ended);
  return stop;
}

/**
 * Makes sure the phone's sheet slides away when it closes from rest (issue 735). Base UI removes
 * the sheet a frame into its close if the popup lists no running animation then, and WebKit
 * sometimes listed none, so the sheet vanished at once. If no slide shows when the close starts,
 * this runs the same slide itself, at `close` as the sheet's own slide is, which Base UI then
 * waits for. Returns a way to stop watching.
 */
function slideAwayFromRest(popup: HTMLElement): () => void {
  let leftRest = false;
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.attributeName !== "data-rested") continue;
      leftRest = record.oldValue !== null && !popup.hasAttribute("data-rested");
    }
    if (!leftRest || !popup.hasAttribute("data-ending-style")) return;
    leftRest = false;
    if (reducedMotion()) return;
    // Reading the style brings it up to date, so a slide the browser hadn't started yet starts.
    const closed = getComputedStyle(popup).transform;
    if (popup.getAnimations().length > 0) return;
    popup.animate([{ transform: "none" }, { transform: closed }], motionToken("close"));
  });
  observer.observe(popup, {
    attributes: true,
    attributeFilter: ["data-rested", "data-ending-style"],
    attributeOldValue: true,
  });
  return () => observer.disconnect();
}

/**
 * Whether the sheet opened while a page change ran, so it arrives with its page rather than
 * sliding in on its own over the page's slide (ticket 600, design language 1.6 rule 5).
 */
const WithPage = React.createContext(false);

/** Whether a page change is under way (`changePage` marks the page's root while it runs). */
const pageMoving = () =>
  typeof document !== "undefined" &&
  document.documentElement.hasAttribute("data-page-move");

/**
 * The app's Sheet (design language 2.1): on a phone a Drawer from the bottom, which a swipe down
 * closes just as Close does (ticket 404); on a wider screen a Sheet from the right. Its parts
 * below follow whichever it is.
 */
export function AppSheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const phone = useIsPhone();
  // Set once Base UI says the open has finished, and cleared as soon as the sheet is asked to
  // close, so the next opening slides on its layer from the start.
  const [rested, setRested] = React.useState(false);
  if (!open && rested) setRested(false);
  const popup = React.useRef<HTMLDivElement | null>(null);
  const waiting = React.useRef(() => {});
  const settled = (isOpen: boolean) => {
    waiting.current();
    if (isOpen) waiting.current = whenArrived(popup.current, () => setRested(true));
    else setRested(false);
  };
  React.useEffect(() => {
    if (!open) waiting.current();
  }, [open]);
  // The sheet rests the moment its slide ends, not only once Base UI says the open finished,
  // which on a busy phone comes later: in that gap WebKit drew the sheet one frame far below
  // its place (issue 715).
  React.useEffect(() => {
    if (!phone || !open) return;
    const ended = (event: TransitionEvent) => {
      if (event.target !== popup.current || event.propertyName !== "transform") return;
      waiting.current();
      flushSync(() => setRested(true));
    };
    document.addEventListener("transitionend", ended, true);
    return () => document.removeEventListener("transitionend", ended, true);
  }, [phone, open]);
  // Noted as the sheet opens, and kept while it stays open.
  const [opened, setOpened] = React.useState({ open, withPage: open && pageMoving() });
  if (open !== opened.open) setOpened({ open, withPage: open && pageMoving() });
  return (
    <IsDrawer.Provider value={phone}>
      {phone ? (
        <Drawer
          open={open}
          onOpenChangeComplete={settled}
          onOpenChange={(next, details) => {
            // A Select, menu, Callout or Alert Dialog opened from the sheet is a Radix layer
            // drawn outside it: while one is open, a press outside the sheet and Escape are that
            // layer's, which closes it and leaves the sheet, as one Radix layer over another
            // does. An open Select takes the page's presses, so a tap beside its list lands on
            // the page's root, in no layer at all (issue 734).
            const belongsToALayer =
              (details.reason === "outside-press" &&
                (inALayer(details.event.target) || aLayerIsOpen())) ||
              (details.reason === "escape-key" && aLayerIsOpen());
            if (belongsToALayer) {
              details.cancel();
              return;
            }
            onOpenChange(next);
          }}
        >
          <PopupRef.Provider value={popup}>
            <Rested.Provider value={rested}>{children}</Rested.Provider>
          </PopupRef.Provider>
        </Drawer>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <WithPage.Provider value={opened.withPage}>{children}</WithPage.Provider>
        </Sheet>
      )}
    </IsDrawer.Provider>
  );
}

/**
 * The layers a sheet opens over itself, drawn outside it: Radix's Select, menus and Popover (a
 * Callout is one) in their popper, an item-aligned Select's list, and its dialogs.
 */
const LAYER =
  "[data-radix-popper-content-wrapper], [role=listbox], [role=menu], [role=dialog], [role=alertdialog]";
const DRAWER = '[data-slot="drawer-popup"]';
/** A Combobox's open list, drawn inside the wide screen's Sheet (ticket 438). */
const COMBOBOX_LIST = '[data-slot="combobox-content"][data-open]';

function outsideTheSheet(layer: Element): boolean {
  return layer.closest(DRAWER) === null;
}

function inALayer(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const layer = target.closest(LAYER);
  return layer !== null && outsideTheSheet(layer);
}

function aLayerIsOpen(): boolean {
  return [...document.querySelectorAll(LAYER)].some(outsideTheSheet);
}

/**
 * The sheet itself, scrolling when its content is taller than the screen. With `focusSheet`,
 * opening focuses the sheet rather than its first field, so a phone's keyboard stays down until
 * the Owner taps a field. `small`, for a row's fix (2.1): a small centred Dialog when wide, and
 * on a phone the same Drawer, only as tall as what it holds, since nothing in it changes.
 */
export function AppSheetContent({
  className,
  children,
  focusSheet = false,
  small = false,
}: {
  className?: string;
  children?: React.ReactNode;
  focusSheet?: boolean;
  small?: boolean;
}) {
  const drawer = React.useContext(IsDrawer);
  const rested = React.useContext(Rested);
  // The phone's sheet shares its popup with AppSheet, which waits on its slide (issue 683).
  const own = React.useRef<HTMLDivElement>(null);
  const popup = React.useContext(PopupRef) ?? own;
  const [sheet, setSheet] = React.useState<HTMLDivElement | null>(null);
  const withPage = React.useContext(WithPage);
  // The popup, watched while it is in the page so it slides away whole (issue 735).
  const watched = React.useCallback(
    (element: HTMLDivElement | null) => {
      popup.current = element;
      if (!element) return;
      const stop = slideAwayFromRest(element);
      return () => {
        stop();
        popup.current = null;
      };
    },
    [popup],
  );
  if (drawer) {
    return (
      <DrawerContent
        ref={watched}
        // One fixed height, scrolling inside, so the top edge never moves as the content
        // changes, an error or another pane included (ticket 191, design language 1.6).
        className={cn(small ? "h-auto" : "h-[92dvh]", className)}
        initialFocus={focusSheet ? popup : true}
        data-rested={rested ? "" : undefined}
      >
        <div
          data-slot="sheet-scroll"
          className="scroll-fade min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
        <DrawerClose className="absolute top-1.5 right-1.5 inline-flex size-9 items-center justify-center rounded-md opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden pointer-coarse:top-0.5 pointer-coarse:right-0.5 pointer-coarse:size-11">
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </DrawerClose>
      </DrawerContent>
    );
  }
  // Sheet and Dialog are both Radix's Dialog, so the Sheet's root, title and description serve it.
  if (small)
    return (
      <DialogContent className={cn("gap-0 p-0 sm:max-w-sm", className)}>
        {children}
      </DialogContent>
    );
  return (
    <SheetContent
      ref={setSheet}
      side="right"
      // It scrolls inside, as the phone's does, so what it shows can change in place while its
      // edge and Close stay put (ticket 468). Opened with its page, it and its overlay arrive with
      // the page and don't slide or fade in again.
      className={cn(
        "max-h-[92dvh] gap-0 overflow-hidden sm:max-w-lg",
        withPage && "data-[state=open]:animate-none",
        className,
      )}
      overlayClassName={withPage ? "data-[state=open]:animate-none" : undefined}
      // Escape while a Combobox's list is open is the list's (ticket 438), as a Radix layer's
      // would be: it closes the list and leaves the sheet.
      onEscapeKeyDown={(event) => {
        if (sheet?.querySelector(COMBOBOX_LIST)) event.preventDefault();
      }}
      onOpenAutoFocus={
        focusSheet
          ? (event) => {
              event.preventDefault();
              (event.currentTarget as HTMLElement).focus();
            }
          : undefined
      }
    >
      {/* A Combobox's list is drawn inside the Sheet, within its focus trap and pointer lock. */}
      <ComboboxContainer.Provider value={sheet}>
        <div
          data-slot="sheet-scroll"
          className="scroll-fade flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
      </ComboboxContainer.Provider>
    </SheetContent>
  );
}

/** The sheet's header; its title and description keep the Sheet's slots in either form. */
export function AppSheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  const drawer = React.useContext(IsDrawer);
  return drawer ? (
    <DrawerHeader data-slot="sheet-header" className={className} {...props} />
  ) : (
    <SheetHeader className={className} {...props} />
  );
}

/** What the sheet's title and description take: their words, and classes on top of the slot's. */
type SheetText = { className?: string; children?: React.ReactNode };

export function AppSheetTitle({ className, children }: SheetText) {
  const drawer = React.useContext(IsDrawer);
  return drawer ? (
    <DrawerTitle data-slot="sheet-title" className={className}>
      {children}
    </DrawerTitle>
  ) : (
    <SheetTitle className={className}>{children}</SheetTitle>
  );
}

export function AppSheetDescription({ className, children }: SheetText) {
  const drawer = React.useContext(IsDrawer);
  return drawer ? (
    <DrawerDescription data-slot="sheet-description" className={className}>
      {children}
    </DrawerDescription>
  ) : (
    <SheetDescription className={className}>{children}</SheetDescription>
  );
}

/** The body under a Sheet's header, with room for a phone's home indicator. */
export function AppSheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid gap-5 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]",
        className,
      )}
      {...props}
    />
  );
}
