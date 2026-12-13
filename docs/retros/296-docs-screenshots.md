# Retro: ticket #296, docs screenshots made from seeded data (this PR)

**Went well**

- The e2e harness already seeds everything a picture needs through the API, so the screenshot spec is a seed, a list of scenes and one `toHaveScreenshot` per scene and Appearance. A new picture is one entry in `SCENES`.
- The proof the ticket asked for held on the first try: a one-letter edit to the Idea field's placeholder failed both pictures with 653 pixels different and a diff image, well past the 100-pixel tolerance; putting it back passed. Two `pnpm docs:screenshots` runs in a row left both files byte for byte the same.
- The fonts are bundled (Geist, Monaspace), so a picture made on the build box should match GitHub CI's Ubuntu runner, which uses the same Playwright Chromium.

**Went badly**

- The harness's folders live under a throwaway `/tmp/kf-test-…` folder, so the first pictures showed a path that changed every run and looked like a real one. The spec now shows the harness's root as `/Users/owner` in every read the page makes, the same placeholder Home the docs use; the server is untouched.
- The board opened on the Flow of the last Idea moved (Wayfinder), not Grill, and the tap that picked Grill left a focus ring in the picture. The scene picks the tab and then drops focus.
- The pictures had to wait for the visual flair (#275) before their baselines were final, since flair changes how every pictured screen looks. Merging main after it landed failed both pictures on the TopBar's hairline and the tabs' underline, which is the check working; `pnpm docs:screenshots` made them again.

**What review found** (after main merged the docs-link and public-text checks): the screenshots
check read the pages with image patterns of its own beside `test/docs-links.ts`'s, so it now
asks that reader; a changed picture was a file the blast-radius rules didn't know, so it ran
every test, and now runs only the screenshot spec and its check (Red, then Green, and ADR 0051's
list); CONTRIBUTING and `docs/agents/docs.md` named two docs checks where there are now three.
After the merge the pictures still matched main's screens within the tolerance, and a changed
placeholder failed both again with a diff image.

**Docs drift:** none. The README shows the board, CONTRIBUTING lists `pnpm docs:screenshots` and when to run it, in this PR.

**UX drift:** none. No UI changed; the pictures show the app as built.

**Change**

- A scene that needs a tab, a sheet or a view open says so in its `open`, and drops focus before the picture, so no focus ring or half-run motion reaches the docs.
