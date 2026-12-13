# Grill: each colour means one thing (#182), and the same job uses the same component (#183)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #182 and #183 and their comments, Storyboards 1, 2, 9, 13, 15
and 16, design language §1.1, §1.2, §1.5, §1.6, §1.7, §2.2, §3.2, §3.3 and §3.4, ux principles
24, 25 and 26, ADRs 0024, 0029, 0032, 0046, 0047 and 0048, the design language audit
(`docs/research/design-language-audit.md` §2.1 to §2.3), the triage of 13 Dec and the code on
`main`. The calls the agent made are marked **(call)**.

## The Intent

No Intent of its own: both tickets carry every Intent's screens. Principle 24, "each colour
means one thing", and principle 25, "the same job looks and works the same everywhere". The
design language already says what each role and component is for (§1.1, §2, §3.4); the code
drifts from it in the places the audit lists. These two tickets bring the code to the docs, so
the docs change little and the tests hold the rules from now on.

## What is already done

Read on `main` (1640c9a), item by item against the audit:

- The board's and Home's first load already show a Skeleton after a second (ticket 189,
  `e2e/page-transitions-phone.spec.ts`). Only the Reading view's first page still spins.
- A Select's list and menus already take the open and close motion tokens (`index.css`, the
  `select-content` and `dropdown-menu-content` slots).
- Removing a Stage already asks, by an outline Button with danger text, `Remove “name”?`,
  `Keep it` and a destructive `Remove Stage`; Delete Idea already does.
- Removing a Route no longer asks: Storyboard 16 settled it (#442), and #183's comment drops it.

## Questions and answers

1. **Which grills clash with these?** The triage's item 6: "#182 vs #176 vs #363 vs #364: the
   attention colour for GitHub trouble and Not applied; #182 owns the roles, the others apply
   them." **(call)** #182 adds the roles and moves every existing warning off danger, the GitHub
   line's trouble, the Not applied note and its chip's mark, and a Missing Workspace's badge
   included, since that is one colour change in each place and the theme test that forbids
   danger for a warning can't pass with any left. So #176 keeps its failed Update notice and
   its drag hint and drops "GitHub trouble uses the attention colour"; #363 keeps the note's
   place, its two values and its two actions, on the note already in the attention colour, and
   still owns Dismiss's replacement; #364 builds its status line words on the same attention
   roles. Each gets a comment. Item 7 (Home's Workspace cards, #177 first) touches this only in
   one badge's variant, which merges cleanly beside #177's build.
2. **What are the new tokens' values?** Primer's (ADR 0024): `status-danger` is
   `fgColor-danger` (light `#d1242f`, dark `#f85149`), `status-done` is `fgColor-done` (light
   `#8250df`, dark `#ab7df8`), and `status-attention-muted` is `bgColor-attention-muted`
   (light `#fff8c5`; dark `#bb800926`, written solid as it shows over the dark page, `#272215`,
   so the contrast test can read it). **(call)** `overlay` keeps today's dim, black at 50%,
   rather than Primer's light backdrop: the Sheet's overlay is another track's (#404, the Drawer)
   and has to match the dialogs' until that track takes the token, and a lighter dim in dark
   would leave a dialog over a sheet hard to tell from it. A change of the dim's value is then
   one line.
3. **How is danger told from a warning, so a test can hold it?** Danger is for work that failed
   or stopped, and failing work is the one thing announced as an alert (§3.2: "Ambient notices
   use `role="status"`; only failing work uses `role="alert"`"). **(call)** So the rule the test
   holds is: an Alert drawn in danger carries `role="alert"`, and danger text is
   `status-danger`, never `destructive`, which is a fill (the audit's item 14). A warning drawn
   in danger then fails the test twice over. The three notices drawn in danger today that are
   failed reads (Recover's, the Version card's, the folder picker's) are failing work, so they
   keep danger and become `role="alert"`.
4. **How does an attention notice look?** **(call)** As Primer's warning: the
   `status-attention-muted` wash, its border the same, its icon and title in
   `status-attention`, its description in `muted-foreground`. One `attention` variant on the
   Alert and the Badge, so the Host notice, Limited, Waiting's notice, the Not applied note and
   a Missing badge all draw it one way. Today `PageNotice` draws attention as a foreground
   token on the border (the audit's item 15). Attention text on its wash reaches 4.5:1 in both
   Appearances (4.51 light, the tightest; the contrast test holds it).
5. **What turns `status-done`?** A finished Ticket's `CircleCheck` and words, and a Finished
   Session's ringed dot (§1.1's Done row). **(call)** A merged PR has no mark in the UI yet, so
   nothing else changes; green then means running only.
6. **How is the current Idea marked?** As Selected (§1.1): its chip on `accent` with a
   `foreground` border, never the focus ring's colour. Focus keeps the ring, so a focused
   current chip shows both.
7. **What text is under 12 px?** Two places, both on the Metro line: a stop's count Badge and
   a line's name on a wide board, at 10 px. **(call)** Both go to Caption, 12 px, the count's
   Badge growing from 16 to 20 px to hold it. The theme test fails on any arbitrary text size
   under 12 px (`text-[10px]`, `text-[0.6rem]`).
8. **One code-block style: which?** The Code style (§1.2): Monaspace Neon at 13 px, on
   `muted`, with the 6 px inner radius (§1.5) and 8 by 12 px padding, wrapping its lines.
   **(call)** Both the Markdown `pre` and a tool's shown text take one `.code-block` class, and
   both wrap: phone first, a sideways scroll inside a turn is a second scroll to find. Inline
   code takes the same radius, as nothing else may have one (§1.5).
9. **The terminal's font?** From `--font-mono` (§1.2: "from `--font-mono` only"). **(call)**
   The terminal reads the token, and while Monaspace Neon is still loading it uses the same
   stack without it, as it does today with its own list (ADR 0021): one list, so the two can't
   drift again.
10. **Which confirmations change?** Delete Workspace only: its opening button becomes outline
    with danger text, its title `Delete “alpha”?`, its cancel `Keep it` (Storyboard 15, steps 2
    and 3). Delete Idea and Remove Stage already read so. **(call)** Finish's dialog is not a
    confirmation of something destroyed: Storyboard 9 redraws it whole (its three Buttons and
    `Keep it at Retro`), and that is Storyboard 9's ticket, not this one.
11. **One Alert anatomy: what does each notice get?** An icon, a title, then its words and
    actions. **(call)** The Alert is ambient unless told otherwise: its default role becomes
    `status`, so a notice can't be an alert by forgetting; only a danger Alert says
    `role="alert"` (question 3). The Session page's four notices and the Reading view's notice
    gain their icons (`CircleAlert` for a lost conversation, `RotateCcw` for Exited and Stopped,
    as Carry on is their way on, `Square` for an ended Session) and titles where they had only
    words. No status region sits inside another: a Spinner inside a Skeleton's status region
    is hidden from it.
12. **One dismiss control?** An X icon button at the target size (44 px coarse, 36 px fine),
    named `Dismiss`. **(call)** The Session page's lost-conversation notice's X grows to the
    target. The Not applied note's text `Dismiss` stays until #363 replaces it with `Keep
    GitHub's` and `Use mine`; changing it here would be built twice.
13. **One disclosure chevron?** `ChevronRight`, turning down (90°) as it opens, as the
    Reading view's tool rows and Progress do. The Metro line's fold of Done Ideas drops its
    `ChevronDown` that turned 180°.
14. **One section heading style?** Heading (§1.2): 16 px, medium, `tracking-title`, as
    Settings' sections have. **(call)** The Idea sheet's and Recover's `h2`s and a wide board's
    line headings take it. A `FieldLegend` stays where it names a group of fields, which is a
    form's label, not a section.
15. **Icons?** Workspace settings opens from `SlidersHorizontal` (it is `Settings2` today,
    which looks like Settings), and the Terminal view is `SquareTerminal` everywhere
    (`TerminalSquare` is lucide's old name for the same picture). A test bans the two old names.
16. **A busy button's Spinner?** Every Host action's Button and dialog action takes `busy`: it
    is off at once and shows a Spinner beside its words after 1 s (§3.4), its words staying so
    nothing moves. **(call)** The Spinner is hidden from screen readers there, since the button
    being off already says it.
17. **The Reading view's first load?** A Skeleton of three turns after 1 s in place of the
    Spinner (Storyboard 2's Loading row; §2.2: "Skeleton: a page or list whose layout is known").
    Older turns keep their Spinner: one more page above, of unknown height.
18. **An ADR or a glossary word?** Neither. Each change brings the code to what the design
    language already says, and is cheap to undo; no thing joins the model.

**UX:** no Storyboard's tap budget moves. Storyboards 1, 2, 13, 15 and 16 have gap rows that
these close; each PR updates its rows. **Docs:** design language §1.1 (the overlay's value,
the attention notice's look), §1.2 (the code block), §3.2 (roles), §3.4 (the busy button);
the guide pages that name Workspace settings' icon or the notices' colour; the docs
screenshots of screens whose colours change, made again with `pnpm docs:screenshots`; this
record; a retro per PR.

## Tickets

Seven, small and apart, each its own PR:

- A. Danger means failed or stopped; warnings take the attention colour (#182).
- B. Done is its own colour, and the current Idea is Selected (#182), after A.
- C. Text is never under 12 px, code reads one way, and dialogs dim with the overlay (#182),
  after A.
- D. Delete Workspace asks as Delete Idea does (#183).
- E. Every notice has one anatomy and is polite unless work failed (#183), after A.
- F. One chevron, one heading and one icon for each thing (#183).
- G. The Reading view's first load shows a Skeleton, and a busy button its Spinner (#183),
  after E.
