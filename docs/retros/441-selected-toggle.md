# Retro: issue 441, a picked toggle had no foreground border (this PR)

**Went well**

- Found by the fresh-context outside review of Storyboards 14 to 17 (#288, miss 14). The fix is
  one class on the outline toggle in `components/ui/toggle.tsx`, so every ToggleGroup that draws
  outline (Appearance, the Design page's examples) is Selected the same way at once.
- The phone e2e read the computed border against the page's foreground in light and dark, and
  went red in both before the change.

**Went badly**

- shadcn's toggle marks "on" with `bg-accent` only. The design language's Selected role
  (§1.1) has said "with a `foreground` border" since the audit, but no check held the
  components to it, so it took an outside reviewer looking at a picture to see it.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: the class sits on the outline variant only, since the default variant has no
  border to colour; the key row's modifier toggles keep their own `border-primary`, which
  `cn` lets win. Focus stays `ring`. Nothing hard, no smells.
- GitHub CI, first run: the guide's `reading-waiting` screenshots failed, since the Session's
  view switch is an outline ToggleGroup too and its picked view now has the border. Made again
  with `pnpm docs:screenshots`; running the docs screenshots before the push would have caught it.
- Spec: both criteria met: the border is `foreground` when picked and not otherwise, in both
  Appearances, and the contrast test passes.

**UX drift:** a role the docs held and the components didn't; held now by the e2e for
Appearance. A check across every Selected control would be wider than this ticket.

**Way through:** no change; Storyboard 17's walk passes.

**Did the docs drift?** Storyboard 17's as built and Gaps follow. The branch and worktree go
with the merge.

**Change**

- When a ticket applies a colour role, test the role's every part (face and border), not the
  part the library already draws.
