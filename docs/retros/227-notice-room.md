# Retro: #227, what a notice covers on a phone can be scrolled out from under it (PR #279)

**Went well**

- The room lives in one place, `PageMain` with `useNoticeRoom()`, and the three phone pages (Home, Workspace, Settings) only swapped their scroll area for it, so every TopBar notice gets the room, not only the Host notice.
- `easingCurve()` in `motion.ts` lets a script's glide follow a motion token's own cubic-bezier, tested on its own in vitest, so the glide back matches what CSS does at `open`.
- The e2e measured what the Owner would feel: no layout shift as the notice comes and goes, the field and its "Waits for the Host" line clear of the notice, and a tap landing on the field.

**Went badly**

- Chrome counted the room's padding as a layout shift when the scroll was clamped or room below went in the same frame; it took reading everything first, padding the bottom while the scroll needs it and trimming two frames later to keep the shift under 0.001.
- The motion check's border colour fix (the browser reports `border-color` as four sides) had to ride in both this PR and #278, because both met the same flaky Sheet motion test on a busy machine.
- The wide board, which scrolls in a ScrollArea, and the Design page were left out; a notice there still covers the top strip.
- It merged last of three PRs brought up to date together (#274, #278, then this); main's merge met this PR's TopBar change cleanly, and the shared border-colour fix arrived from #278 with identical lines.

**UX drift:** none. No new control: scrolling is the Owner's own gesture, the notice still slides in over the top (1.6, rule 3), and the glide is motion at a token; design language 3.2 says it.

**Clear-up:** GitHub deletes the head branch on merge; the worktree and local branch go in the same step (ADR 0049).

**Change**

- When two tickets built in parallel both need the same fix to a shared check, the fix goes to main in its own small PR first, and both branches merge it from there.
