# Retro: issue 474, danger means work failed or stopped; warnings take the attention colour (this PR)

First ticket of #182, grilled with #183 in `docs/grills/2026-12-13-colour-and-components.md`.

**Went well**

- The design language already named every role (§1.1); only the tokens and the components lagged.
  So the grill settled the three clashes the triage listed (#176, #363, #364) in one answer: the
  colour change belongs to the ticket that owns the roles, and each neighbour got a comment.
- The rule "danger is failing work" had a test-shaped form in §3.2 already: failing work is the
  one thing announced as an alert. A danger notice without `role="alert"` is then a warning drawn
  in danger, so the theme test catches it without knowing what each notice means.
- `storyboard-world.ts` and the stand-in's `gh-silent` file made all three warnings (GitHub out
  of reach, a change it didn't apply, a Missing folder) one short phone e2e.

**Went badly**

- Three existing e2e read a failed read's notice as `role="status"`, so they failed once the
  notice became an alert. They encoded the old role, not a rule; they read `alert` now.
- Main moved the two Reading view screenshots while this branch remade them, a binary conflict;
  took main's and made them again after the merge.
- Storyboard 13's walk failed its 100 ms long-frame check under a parallel run and passed alone.

**What review found** (two passes, one after the other, each from a fresh read of the diff; no
sub-agent tool here)

- Standards: nothing hard. Judgement calls kept: the Alert and the Badge each define their own
  `attention` variant (two vendored components, each its own cva); the theme test reads an
  Alert's opening tag up to the first `>`, which an arrow function in an attribute would cut
  short (none does today).
- Spec: every criterion met. Beyond the ticket's words, on purpose: the Session row's attention
  badge and Recover's missing-transcript badge take the same attention variant (the grill's one
  attention badge), and the test also covers `components/ui/`, so a field's error and a danger
  menu item now use `status-danger` too.

**UX drift:** none left; the attention notice's look is in §1.1 now.

**Way through:** no tap budget moves. Storyboards 1 and 13 lose their gap rows for #182 and the
one for #176's GitHub trouble.

**Did the docs drift?** Design language §1.1, Storyboards 1 and 13, the Design page's roles and
three screenshots (Host lost, the Reading view's Waiting notice in light and dark) change here.
The branch and worktree go with the merge.

**Change**

- When a ticket changes a notice's role, grep the e2e for `getByRole("status")` near it first.
