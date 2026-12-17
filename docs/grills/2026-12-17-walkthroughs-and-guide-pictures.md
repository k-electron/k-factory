# Grill: walkthrough videos in the README, and a highlighted picture per guide section

17 Dec 2026. A short grill with `/grill-with-docs` by an agent standing in for the Owner: no answer
needs the Owner's judgement. The ask, in the Owner's words: "Can you make nice desktop and phone
walkthrough videos and put them in the readme [...]? And grab both desktop and phone screenshots
with highlighting on a per feature basis and insert in the appropriate places in the user guide".
Every answer is the agent's, from ADR 0049 (docs change with the change), the docs screenshots of
ticket 296 (`e2e/docs-screenshots-phone.spec.ts`) and the Owner's earlier rule for demo videos:
"recorded locally on the build box [...] not burning GitHub ci on demo video related stuff". The
calls the agent made are marked **(call)**.

## Questions and answers

1. **What is a walkthrough?** One recording per Device, phone and desktop, of the Owner's main
   day: Capture an Idea, start it, answer the Grill, take a Route, read the sheet. Seeded,
   made-up data and the stand-in `claude`, as every docs picture. About a minute each, with a
   caption for each step and a mark where each tap lands, and the app's own motion, not reduced.
2. **What format?** **(call)** Animated WebP, `docs/walkthroughs/<device>.webp`. GitHub shows a
   repo's image inline in the README as an `<img>`, animation and all, but shows a repo's video
   file only as a link: a video plays inline only when uploaded through GitHub's web editor,
   which no script can do. WebP is a fraction of a GIF's size at the same quality.
3. **Where is it recorded?** On the build box, by `pnpm docs:walkthroughs`, never in CI (the
   Owner's rule for demo videos). It records with Playwright and encodes with ffmpeg, a
   developer tool like Chromium, not a dependency of the app.
4. **How does it stay in sync?** **(call)** The walk is a Playwright spec that runs in CI like any
   other, without recording: when a step's control changes, the walk fails and names the step,
   so the PR records it again, as a docs screenshot is made again (ADR 0049). Only
   `pnpm docs:walkthroughs` records. A unit test checks each walkthrough is shown by the README
   and under its size limit.
5. **What does a highlight look like?** A spotlight drawn by the test over the page before the
   picture: the rest of the page dimmed, the feature ringed in the brand blue with a soft glow,
   following its rounded corners. It is the test's, not the app's, so the product has no
   docs-only code.
6. **Which pictures get one?** Each guide section that tells the Owner to look at or tap
   something on screen gets a phone and a desktop picture of it, the feature highlighted, under
   its heading. A section about what happens out of sight (where a worktree lives, the
   Preview's address) gets none. The README's three pictures stay unhighlighted, in light and
   dark: they show the app, not one feature.
7. **Desktop at what size?** 1280 × 800, the desktop project's, at its own pixels, so a picture
   stays under the 200 KB limit. The guide shows a phone picture 250 px wide and the desktop one
   500 px wide, side by side where the page is wide enough.
8. **Names?** **(call)** `docs/screenshots/<scene>-<device>-<appearance>.png`, the existing
   pictures renamed with `-phone`, so every picture says which Device it shows.
9. **Is each picture still a visual baseline?** Yes: the one spec runs on the phone and desktop
   projects, so a UI change that alters any guide picture fails until it is made again in the
   same PR, as now.
10. **Docs?** The README embeds the two walkthroughs; each guide page gets its pictures;
    CONTRIBUTING and `docs/agents/docs.md` say how to make them again.
