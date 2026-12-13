# 55. A phone's sheet is shadcn's Base UI Drawer

The design language (§2.1) and Storyboards 2, 5, 6, 7, 9, 15 and 16 draw a phone's sheet (an Idea's, Workspace settings, a Stage's editor) as a Drawer from the bottom that a swipe down closes as Close does. The app had a Radix Sheet from the bottom with no swipe. shadcn's Drawer in its Radix style (`new-york-v4`, this repo's) is built on `vaul`, whose README now says it is no longer maintained; its Base UI style (`base-nova`) builds the Drawer on Base UI's own instead. Ticket 404 needed a new dependency either way, which the working rule left to the Owner.

## Decision

- **The Owner's call, in the Owner's words:** "I would prefer a library, but one that is reputed, widely used and maintained. I think vaul is not maintained anymore." So the one dependency added is `@base-ui/react` (1.9.0, from the npm registry, past `minimumReleaseAge`), from the team behind Radix and Floating UI, maintained, and what shadcn now builds its Base UI style on.
- **One component from the `base-nova` registry.** `web/src/components/ui/drawer.tsx` is shadcn's Base UI Drawer, copied from `base-nova` with its `cn` import changed, as every other component is copied from `new-york-v4`. `components.json` keeps the `new-york` style and no other component changes library: Radix stays for everything else. Its look is fitted to the design language as `sheet.tsx`'s was: the raised face and `shadow-overlay`, 92 dvh at most, the Sheet's overlay, and only transform and opacity move.
- **`AppSheet` picks the form.** On a phone (`useIsPhone`) its parts are the Drawer's; on a wider screen, the Radix Sheet from the right as before. The sheets use `AppSheet`, `AppSheetContent`, `AppSheetHeader`, `AppSheetTitle` and `AppSheetDescription`, so no sheet says which it is. The header, title and description keep the Sheet's slots in both forms.
- **A swipe is Close.** The Drawer reports a swipe as `onOpenChange(false)`, the same call Close makes, so a swipe goes back by the sheet's own way back (ADR 0044) and leaves nothing in history. A swipe that starts in content scrolled down scrolls it; at the top it pulls the sheet down (Base UI's own rule).
- **Radix layers over the Drawer stay theirs.** A Select, menu or Alert Dialog opened from a phone's sheet is a Radix layer drawn outside the Drawer. A press in it, or its Escape, would otherwise also close the sheet, so `AppSheet` cancels the Drawer's outside-press and Escape when they come from such a layer.
- **Motion.** The Drawer slides by transition, at `open` up and `close` down, sooner after a quick flick, and follows the finger at once (index.css). With reduced motion it fades in place and fades out from where a swipe lets it go (ADR 0029).

## Considered Options

- **shadcn's Radix Drawer, on `vaul`.** One command and the same style, but `vaul` is unmaintained, which the Owner ruled out.
- **A swipe hand-built on the Radix Sheet.** No dependency, but a touch gesture with scroll hand-off, velocity and its own motion is the kind of thing PRINCIPLES.md 11 sends to a library, and the Owner preferred one.
- **Moving the app to shadcn's Base UI style.** `components.json`'s style can't change after initialisation, and moving every component off Radix is far more than a swipe; nothing else needs it.

## Consequences

- Two primitive libraries ship: Radix for most components, Base UI for the Drawer. A component that needs Base UI later (shadcn's Base UI Combobox needs no `cmdk`) can come from `base-nova` the same way, with its own ADR line.
- **The Combobox (ticket 438)** is shadcn's Base UI Combobox from `base-nova`, its filter inside its list (Base UI's "input inside popup") and fitted as the Select is: the trigger 44 px on a phone, the list at `shadow-floating` on the raised face. Base UI focuses the filter when the list opens from a mouse or keys and the list itself when a touch opens it, so a phone's keyboard stays down. Opened from a wide screen's Radix Sheet, its list is drawn inside the Sheet (`ComboboxContainer`), within the Sheet's focus trap and pointer lock, and Escape while it is open closes only the list. No new dependency.
- `pnpm dlx shadcn add drawer` in this repo would bring the `vaul` Drawer: the Drawer is copied from `base-nova` by hand (CONTRIBUTING, UI).
- A Radix layer opened from a phone's sheet relies on `AppSheet`'s check; a new kind of layer (one not drawn as a Radix popper, `dialog`, `alertdialog`, `listbox` or `menu`) needs adding there.
