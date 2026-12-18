# Grill: shared pieces replace pasted patterns (ticket 837)

18 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket and its parent (#828), PRINCIPLES.md (9 and 11),
AGENTS.md, ADRs 0028, 0047, 0048 and 0070 (on the branch of ticket 832), design language 1.2,
1.5, 2.3 and 2.4, `test/one-of-each.test.ts` and the code on `main` at 642a575b. The calls the
agent made are marked **(call)**. Nothing here is monumental. The ticket is built in two
parts: part A (title tiers, section heading, fold trigger, sheet group) in one PR, and part B,
the row recipe, in its own PR after it. Facts that turned out wrong when part A was built are
corrected below and marked _(corrected)_.

## The Owner's asks, summarized

Keep the codebase tight: delete a duplicate rather than wrap it, use the shadcn/ui, Base UI or
Radix piece already in `ui/` before writing anything, prefer a variant or class on an existing
`ui/` component to a new file, and make net lines go down. Be pragmatic, phone first.

## What is there today

- **Section heading:** `font-medium text-base tracking-title` is pasted 7 times in 6 files
  (SettingsSection, RecoverPane twice, NeedsYou, Pipeline, IdeaHistory, OnGitHub), because
  `test/one-of-each.test.ts` asks every `h2`/`h3` for those three classes.
- **Fold trigger:** `FoldTrigger.tsx` (chevron plus words on `CollapsibleTrigger`) serves Progress
  (since ticket 831, `TicketsAndChildren.tsx`) and IdeaSessionStart. Pipeline's "Empty Flows" and
  TranscriptItem's `Folded` paste the same markup with other sizes (`size-3.5` chevron, `gap-1`,
  `text-xs`, `w-fit`). MetroLine's Done Stop folds from its pill; IdeaQueue's "Show all N" is a
  ghost Button (design language 3.8).
- **Title sizes in `ui/`:** EmptyTitle 18 px medium `tracking-tight` (Home's and the board's empty
  states override it to Display; _(corrected)_ the Chat view's empty state doesn't, so it drew 18
  px medium, no style in 1.2, and now draws Display); AlertTitle 14 px medium `tracking-tight`,
  `line-clamp-1` (SkillsSetup undoes it twice); DialogTitle and AlertDialogTitle 18 px semibold;
  SheetTitle and DrawerTitle 16 px semibold (IdeaSheet and StageEditor add `tracking-title`);
  CardTitle 16 px semibold.
- **Sheet group:** `rounded-lg bg-shade-band p-3` in SessionRow, IdeaSessionStart and
  OnGitHub (_(corrected)_ ticket 830 had already made it `rounded-lg` on `main`).
- **Rows:** `ListRow`/`ListRowTitle` serve 6 files; NeedsYou, RecoverPane and FolderPicker build
  bare `Item` rows; the whole-row target (`-mx-2 … px-2 min-h-9 pointer-coarse:min-h-11`) is
  hand-rolled 4 times (Progress's ChildRow, OnGitHub's LinkRow, RecoverPane, FolderPicker); the
  meta line is `ItemDescription` with `text-xs` overrides in 5 places and 14 px on Home.

## Questions and answers

1. **What are the three title tiers?** **(call)** The design language's own: Display (24 px,
   600, −0.02 em), Title (16 px, 600, −0.01 em, ADR 0070) and Heading (16 px, 500, −0.01 em).
   Anything smaller is a row's or a notice's title, at Body or Secondary size, not a tier.
2. **Component or class?** **(call)** Class: three font-size tokens in index.css's `@theme`,
   `--text-display`, `--text-title`, `--text-heading`, each with Tailwind v4's own
   `--line-height`, `--letter-spacing` and `--font-weight` modifiers, so `text-heading` is the
   whole style. `--tracking-display` and `--tracking-title` go; `lib/utils.ts` tells
   tailwind-merge the three are sizes, as it already does for `text-code`.
3. **Which primitive takes which tier?** EmptyTitle Display; SheetTitle, DrawerTitle,
   DialogTitle, AlertDialogTitle, CardTitle and the TopBar's `h1` Title; section headings Heading.
   Every caller's override goes (NoIdeasYet, HomePage, IdeaSheet, StageEditor). **(call)** Dialog
   titles drop from 18 to 16 px: that is the tier, and the PR names each screenshot it moves.
   AlertTitle loses `tracking-tight` and `line-clamp-1`, so a title wraps on a phone rather than
   clipping, and SkillsSetup's two undoings go. No `tracking-*`, `text-lg` or `text-2xl` remains
   in `web/src`; the Design page's chapter headings take `text-title`. _(corrected)_ The
   registry's unused DropdownMenuShortcut also wrote `tracking-widest`; it goes too.
4. **Is SectionHeading a component?** **(call)** No: a heading needs its level, its `id` and at
   times a layout class (Pipeline's dot beside the name, NeedsYou's inset), so a component would
   wrap one element to add one class. Each heading is `<h2 className="text-heading">`.
5. **Which fold triggers become one?** **(call)** The fold rows: Progress, IdeaSessionStart,
   Pipeline's Empty Flows and the transcript's `Folded` all use `FoldTrigger`. MetroLine's Done
   pill is a Stop on the line that happens to fold, and "Show all N" is the ghost Button 3.8
   names; neither is a fold row, so both keep `CollapsibleTrigger` with their own look.
6. **FoldTrigger's API?** **(call)** It stays its own file (it adds markup, the chevron, which a
   class can't) and takes `CollapsibleTrigger`'s props: `className` for its place's inset and
   size only, `onClick` for the transcript's `tellFoldToggled`. One look: `size-4`
   `text-muted-foreground` chevron turning 90°, words inheriting their colour, `gap-2`, 36 px, 44
   px on a coarse pointer. Hover belongs to ticket 840. Moving it into `ui/collapsible.tsx` was
   weighed and left: it would put app markup in the registry file and save three import lines.
7. **Sheet group: component, Card variant or class?** **(call)** A class, `@utility sheet-group`
   in index.css (`rounded-lg bg-shade-band p-3`). _(corrected)_ `code-block` and `decor-wash` are
   `@layer components` classes, not `@utility`; `sheet-group` is the first `@utility`, so Tailwind
   knows it and its variants work. A Card variant would need cva in `card.tsx` and fight Card's
   border and padding; layout (`grid gap-2`, OnGitHub's `gap-1`) stays with each caller, and
   nothing overrides its padding.
8. **Row recipe: component or variant?** **(call)** A variant on `ui/item.tsx`: `size="row"` is
   the row's geometry (`-mx-2 flex-1 flex-nowrap gap-2 px-2 py-1 min-h-9
   pointer-coarse:min-h-11`, so its words line up with the heading and a target's hover bleeds
   8 px). `ItemTitle` and `ItemDescription` read it through `group-data-[size=row]/item:`: the
   title regular weight and free to truncate, the description the one meta line, Caption size,
   wrapping (it never hides what an Idea waits on; a long branch name adds `truncate`).
   `ListRowTitle` goes.
9. **What is left of ListRow?** **(call)** The listitem: `ListRow` renders `div role=listitem`
   holding an `Item size="row"`, with `asChild` when the whole row is one link or button (it
   replaces the four hand-rolled targets) and an `action` slot beside the target (OnGitHub's
   Change). Leading icon or status is `ItemMedia`; a trailing control inside a plain row is
   `ItemActions`. What goes in the trailing slot, and hover and busy, are ticket 840's.
10. **Which lists take it?** Ideas: Child Ideas and Tickets (Progress, TicketList). Sessions:
    NeedsYou, History, Recover. Workspaces: the folder picker's rows, which carry a Workspace's
    name. **(call)** Home's Workspaces stay Cards: design language 2.4 picks Card for a
    top-level thing in a grid, and each holds a Pipeline picture. Settings' Stage and Route
    rows, a reorder list with a handle, stay out of scope.
11. **NeedsYou's row on Home?** It takes `size="row"`; its 14 px meta drops to Caption with the
    rest (**(call)**, one meta size; the sheets' rows already draw it so), and its stretched Button
    stays for ticket 840. Design language 1.2's Secondary row loses "row details" to Caption.
12. **The Design page?** 1.2 draws the three tiers, 1.5 a `sheet-group`, 2.3's Collapsible
    uses `FoldTrigger` (its Button trigger goes), 2.4's Item is a `ListRow` with every slot.

## Plan

- **Order:** title tiers, section heading, fold trigger, sheet group, then the row recipe.
- **Split:** one spec, two tickets. Ticket A (the first four, one PR, a Red and a Green per piece)
  after tickets 830 and 832 merge; _(deviation)_ the section heading is the Heading tier's class,
  so it lands with the tiers in one Red and one Green, three pairs in all; ticket B (the row
  recipe) after A and ticket 831, which renames `Progress.tsx` to `TicketsAndChildren.tsx`. Ticket
  840 starts after B.
- **Files, A:** `web/src/index.css`, `lib/utils.ts`; `ui/empty.tsx`, `alert.tsx`, `dialog.tsx`,
  `alert-dialog.tsx`, `sheet.tsx`, `drawer.tsx`, `card.tsx`, `dropdown-menu.tsx`; TopBar,
  IdeaSheet, StageEditor, NoIdeasYet, HomePage, SkillsSetup, SettingsSection, RecoverPane,
  NeedsYou, Pipeline, IdeaHistory, OnGitHub, SessionRow, IdeaSessionStart, FoldTrigger,
  TranscriptItem, DesignPage, DesignFoundations, DesignComponents.
- **Files, B (its own PR):** `ui/item.tsx`, ListRow, TicketsAndChildren, TicketList, OnGitHub,
  IdeaHistory, RecoverPane, NeedsYou, FolderPicker, DesignComponents.
- **Red first,** in `test/one-of-each.test.ts`, which grows from "one heading style" to "one of
  each piece" (the heading test is rewritten, not added to):
  - no `tracking-`, `text-lg`, `text-xl` or `text-2xl` anywhere in `web/src`, `ui/` included;
    the `ui/` titles above carry their tier's class;
  - every own `h2`/`h3` outside the Design page has `text-heading`;
  - `[data-state=open]>svg]:rotate-90` occurs once, in FoldTrigger, and only FoldTrigger and
    MetroLine import both `ChevronRight` and `CollapsibleTrigger`;
  - `bg-shade-band p-3` and `rounded-[10px]` occur nowhere; `sheet-group` is defined once;
  - (B) `w-[calc(100%+1rem)]`, `-mx-2` and `ListRowTitle` occur nowhere outside `ui/item.tsx`
    and ListRow; no file but ListRow, the Design page and SettingsPage renders a bare `<Item`.
    `test/design-specimen.test.ts` asserts the specimen uses each piece. Phone e2e and the docs'
    pictures run as they are; a moved one is named in the PR (dialog titles, NeedsYou's meta).
- **GLOSSARY:** no new terms: UI vocabulary lives in the design language, GLOSSARY.md the domain.
- **ADR:** a line in ADR 0070, "Shared pieces (ticket 837)": three title tiers as font-size
  tokens, one heading class, one fold trigger, one sheet group, one row variant. No new ADR.
- **Docs:** design language 1.2 (tiers table names `text-*`; (B) row details to Caption), 1.5 (the
  group box), 2.3 (Collapsible names FoldTrigger and its two exceptions), (B) 2.4 (the row
  recipe), the 3.12 token table (tracking tokens go); the retro for each part. _(as built)_
  Storyboards name none of the changed sizes, so none changes.
- **Net lines in `src/`:** A about +5, the theme tokens costing what the pasted triggers save
  (_(as built)_ +8: the specimen's sheet group and FoldTrigger's props take the rest);
  B about −30 (four hand-rolled targets, `ListRowTitle`, five meta overrides) (_(as built)_ −14:
  the Design page's row grew by 10 to show its action and state). About −25 in all.
- _(as built, B)_ A plain row is the Item itself with the listitem role; only a row with
  `asChild` or `action` gets a wrapping list item, which also carries its glide name. The meta
  line unclamps with `block`, so a caller's `truncate` still cuts it; Recover's last reply, an
  excerpt, keeps its own 14 px two-line clamp. Needs you's and the folder picker's lists pad by
  the row's bleed so their words keep their place. Retro: `docs/retros/837-row-recipe.md`.

## Overlaps

- **836:** counts in a fold row (`StopCount`, Progress's count) and badges in a row's meta are
  836's number style and status set; this ticket moves them, never restyles them.
- **838:** none in code; both edit the Design page's specimen, so they merge in turn.
- **839:** Home's stat tiles take the title tiers; the Workspace Cards stay Cards here.
- **840:** builds on ticket B: the trailing slot's contents (action or menu), uniform hover
  (today's `hover:bg-accent` is kept) and busy states, and NeedsYou's stretched Button.
