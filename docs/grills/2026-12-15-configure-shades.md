# Grill: Configure's places take their levels and shades (#356)

15 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from #356, Storyboards 14 to 18, design language §1.5, ticket 351's
work just before it and the code. The calls the agent made are marked **(call)**.

## Questions and answers

1. **What is left after #283, #264 and #351?** Measured first. Already built: Home's cards rest
   and lift (#351), Dialogs, AlertDialogs and sheets float at `shadow-overlay` on `shade-raised`
   (#283), the lists of Selects, Comboboxes and menus float at `shadow-floating` (#283), a
   dragged Stage or Route row rides at `shadow-dragged` (#264), and every key row stands on
   `shade-band` (#351). Left: New Workspace's folder rows as a well, the bands under Workspace
   settings' and a Stage editor's headers, the Prompt and Return Prompt as wells, and, from
   Storyboard 18, the Design page's Sections index and its sticky bar.
2. **Which seams are tested?** The phone, light and dark, in a new
   `e2e/configure-shades-phone.spec.ts`: each surface above computes its token's shadow and
   ground, a well keeps its border, nothing in the New Workspace Dialog or a sheet stands off it,
   and the picked Settings tab casts nothing. The contrast unit test gains plain and quiet text
   on a well. The level readers move to `e2e/elevation.ts`, shared with #351's spec.
3. **Every code field a well, or only the Stage's?** Every `kind="code"` field. **(call)** Only
   the Stage editor's Prompt and Return Prompt use it today, and a Prompt is the one field the
   Storyboards draw as a well, so the field kind carries the look.
4. **Does every text colour pass on `shade-inset`?** No. In light, the attention and done status
   colours fall to 4.33 and 4.49 on a well. **(call)** A well holds typed words and quiet lines,
   never a status's words, so the contrast test checks the foreground and muted text on wells,
   and status colours on the surfaces where they are drawn.
5. **The Design page?** Storyboard 18 names #356 for its index (a card at rest) and its sticky
   bar (a band). It is a Configure place, so it is in. **(call)**
6. **Docs?** Storyboards 14, 15, 16 and 18: the rows built here move to as built and their #356
   gaps close; Storyboard 18 has none left, so it reads built as designed. The New Workspace and
   Stage editor screenshots are taken again. The guide doesn't describe shadows.
