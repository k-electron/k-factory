import { XIcon } from "lucide-react";
import * as React from "react";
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
import { SheetLayers } from "./sheetLayers";

/** Whether the sheet around a part is a phone's Drawer rather than a wider screen's Sheet. */
const IsDrawer = React.createContext(false);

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
  useLayerAtEscape(open);
  return (
    <IsDrawer.Provider value={phone}>
      {phone ? (
        <Drawer
          open={open}
          onOpenChange={(next, details) => {
            // A Select, menu, Callout, Combobox or Alert Dialog opened from the sheet is a layer
            // drawn outside it: a press in it is that layer's, and so is Escape while one is
            // open, which closes it and leaves the sheet, as one Radix layer over another does.
            // Escape is judged by what was open as it was pressed: a Base UI Combobox has
            // closed itself by the time the Drawer hears it, by its key or its close watcher.
            const belongsToALayer =
              (details.reason === "outside-press" && inALayer(details.event.target)) ||
              ((details.reason === "escape-key" || details.reason === "close-watcher") &&
                (aLayerIsOpen() || layerOpenAtEscape));
            if (belongsToALayer) {
              details.cancel();
              return;
            }
            onOpenChange(next);
          }}
        >
          {children}
        </Drawer>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          {children}
        </Sheet>
      )}
    </IsDrawer.Provider>
  );
}

/** Whether a layer was open when Escape was last pressed, read before any layer heard it. */
let layerOpenAtEscape = false;

/**
 * While a sheet is open, notes at each Escape, before anything else hears it, whether one of its
 * layers was open, so the sheet leaves that Escape to the layer (ticket 357).
 */
function useLayerAtEscape(open: boolean) {
  React.useEffect(() => {
    if (!open) return;
    let clear: ReturnType<typeof setTimeout> | undefined;
    const note = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      layerOpenAtEscape = aLayerIsOpen();
      clearTimeout(clear);
      clear = setTimeout(() => {
        layerOpenAtEscape = false;
      }, 100);
    };
    window.addEventListener("keydown", note, { capture: true });
    return () => {
      window.removeEventListener("keydown", note, { capture: true });
      clearTimeout(clear);
      layerOpenAtEscape = false;
    };
  }, [open]);
}

/**
 * The layers a sheet opens over itself, drawn outside it: Radix's Select, menus and Popover (a
 * Callout is one) in their popper, an item-aligned Select's list, its dialogs, and a Base UI
 * Combobox's popup.
 */
const LAYER =
  '[data-radix-popper-content-wrapper], [role=listbox], [role=menu], [role=dialog], [role=alertdialog], [data-slot="combobox-content"]';
const DRAWER = '[data-slot="drawer-popup"]';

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
 * the Owner taps a field.
 */
export function AppSheetContent({
  className,
  children,
  focusSheet = false,
}: {
  className?: string;
  children?: React.ReactNode;
  focusSheet?: boolean;
}) {
  const drawer = React.useContext(IsDrawer);
  const popup = React.useRef<HTMLDivElement>(null);
  const layers = React.useRef<HTMLDivElement>(null);
  if (drawer) {
    return (
      <DrawerContent
        ref={popup}
        className={className}
        initialFocus={focusSheet ? popup : true}
      >
        <SheetLayers.Provider value={layers}>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {children}
          </div>
        </SheetLayers.Provider>
        <div ref={layers} data-slot="sheet-layers" />
        <DrawerClose className="absolute top-4 right-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden">
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </DrawerClose>
      </DrawerContent>
    );
  }
  return (
    <SheetContent
      side="right"
      className={cn("max-h-[92dvh] gap-0 overflow-y-auto sm:max-w-lg", className)}
      // A Combobox's popup is a Base UI layer the Radix Sheet doesn't know: a press in it, or
      // the Escape that closes it, is the popup's (ticket 357).
      onInteractOutside={(event) => {
        if (inALayer(event.target)) event.preventDefault();
      }}
      onEscapeKeyDown={(event) => {
        if (layerOpenAtEscape) event.preventDefault();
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
      <SheetLayers.Provider value={layers}>{children}</SheetLayers.Provider>
      <div ref={layers} data-slot="sheet-layers" />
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
