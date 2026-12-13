# Retro: ticket 298, the user guide starts: its index, the first day, Check and Answer (this PR)

**Went well**

- Each new picture is one entry in the screenshot spec's scene list, made from the same seed as
  the README's board, and the check that every picture is shown made the Red commit: five
  pictures, no page.
- Walking the app in the harness before writing caught what the words would have got wrong: the
  folder picker opens beside the newest Workspace, not at Home, and the page title counts
  nothing yet.

**Went badly**

- The first Reading view picture showed the stand-in's test command (`/ask`) as the Owner's
  message. The stand-in's made-up Grill opening now ends on its question by itself, so the
  picture shows a Grill as the Owner would meet it.
- The placeholder Home the pictures show broke the folder picker's next step, which asked the
  Host for the placeholder path; the spec now maps it back in what the page asks.

- The terminal picture passed here and failed on GitHub CI, the same 12660 pixels each run: the
  Spec Prompt's long line wrapped one column sooner there, since the terminal's columns hang on
  the font's measured width. The scene now pictures Build's Prompt, whose lines stop short of the
  edge, and allows the few hundred pixels by which its letters' edges still differ there.

**What review found:** the ticket's Check page names the page title's count, which isn't built
(ticket 172 builds it with the roll-up). The page describes the app as it is; ticket 172 adds the
count to it, as ADR 0049 asks.

**UX drift:** none; no screen changes.

**Did the docs drift?** No: the pages describe today's screens, and the pictures fail when those
change.

**Change**

- Walk a guide page's steps in the harness, with screenshots, before writing it.
