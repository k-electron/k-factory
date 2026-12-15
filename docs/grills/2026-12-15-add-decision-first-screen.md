# Grill: Add decision in an iPhone's first screen (#632)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #632 and its comment, Storyboards 5, 6, 7, 8 and 14, ADR 0030
(UX from inception), ADR 0047 (the UI is chosen by what the Owner is trying to do), ADR 0048
(Storyboards), UX principles 4, 13 and 17, and the sheet as built on `main`, measured in Chromium
at the iPhone 14's 390 × 664 (Playwright's `iPhone 14`, Safari with its bars) with Storyboard 8's
world. The calls the agent made are marked **(call)**.

## Questions and answers

1. **Where does the room go today?** Measured at 390 × 664, the sheet starts at 54 px: the header
   to 136; the Session row to 326 (its reply keeps three lines); On GitHub, with its Separator, from
   346 to 468 (its heading and the Issue's row); the Routes from 509 (`Move to Wayfind`, the
   default, 509 to 553; the second Route; "Continues the running Session" to 625); Move to's
   Select from 657 to past 733; then Progress, with `Add decision` at 774 to 818. It must end by
   664, so it is 154 px short. On a Pixel 7 (412 × 839) it ends at 832, inside 839.
2. **Shrink something or reorder?** Reorder. **(call)** The Session row's three lines are the
   evidence Storyboards 2 and 5 put first, and a 44 px Button can't shrink (principle 29). The
   sheet's order is already the job's order (`SECTION_STEPS`), so the fix is to put each part
   where its job's frequency puts it (principles 4 and 13: what is needed often is up; a rare job
   moves one level down, never off the phone).
3. **Is On GitHub needed above the Moves before a PR?** No. **(call)** Storyboard 5 puts On GitHub
   up because it holds the evidence of a verdict, the branch and the PR (ticket 456). Before a PR
   closes the Issue it holds only the Issue's row, a link out that the Grill, Spec, Tickets and
   Chart Stages rarely need: the Session row is where the Owner reads them. Storyboard 7 already
   puts a queued Idea's On GitHub under its fields for this reason. So On GitHub leads once a PR
   closes the Issue, and otherwise sits under the fields. That frees 142 px.
4. **What if the Issue has something to say?** It still leads. **(call)** A note on the Issue's
   row (Not synced yet, a Stage GitHub doesn't know, a link that failed) is status, and status sits
   on the thing, where it is seen (principle 17, Storyboard 13). A queued Idea keeps Storyboard 7's
   rule as it is.
5. **Is 142 px enough?** No: `Add decision` would end at 676, 12 px past 664. Move to's Select,
   between the Routes and Progress, is the next part to weigh.
6. **Is Move to needed above Progress?** No. **(call)** Move to is the way off the Routes, to any
   Stage (Storyboard 6, ticket 254): rarer than the Routes, and rarer than Progress, whose Tickets
   and Children are the Idea's own work at Tickets, Build, Chart and Wayfind. So when the Idea has
   Progress, Move to sits under it, as its own section; with none, it stays under the Routes as
   now. A queued Idea's Move to stays under its fields (Storyboard 7).
7. **Does the verdict stay in the first screen?** Yes. The Routes keep their place under the
   Session row (or under On GitHub once there is a PR), so Storyboard 5's `Move to Review` and
   Storyboard 6's `Merged → Retro` move up or stay, never down.
8. **Storyboard 14's Enter?** Its walk still said Enter is cut at 390 px "as gap ticket 262 says",
   but #262 is closed and the key rows fit a 390 px phone with ↵ whole. The gap note goes, and
   the walk holds Enter in the first screen on both phones.
9. **Which seams are tested?** A phone spec at the iPhone 14's 390 × 664 in the `phone` project,
   so Chromium holds it too: at Chart with no PR, `Add decision` and `Move to Wayfind` are wholly
   in the first screen, On GitHub sits under the fields and Move to under Progress; with a PR,
   On GitHub leads. The Storyboard 8 and 14 walks run in both phone projects.
