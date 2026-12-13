# Grill: the phone specs run in WebKit on an iPhone too (ticket 391, ADR 0051)

13 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket, PRINCIPLES.md (6, 9 and 10), ADRs 0048 and 0051,
the grill on CI and blast radius (`docs/grills/2026-12-12-ci-blast-radius.md`), the retros of
the Storyboard walks (284, 289, 292, 404), issue #489, `ci.yml` and `playwright.config.ts` on
`main`. The calls the agent made are marked **(call)**.

## The Owner's asks, summarized

Still standing from the CI grill: a reminder that the CI strategy still has to be smart, and
the suggestion that both local runs and GitHub CI might choose judiciously which tests to run, based on the blast radius of a change The ticket: mobile web is the primary surface and the Owner's phone is an iPhone, but
the phone specs run only in Chromium on a Pixel 7.

## What is there today

- `playwright.config.ts` has three projects: `phone` (Pixel 7, Chromium, every spec), `desktop`
  (the specs not named `-phone`) and `iphone` (iPhone 14, WebKit, the Storyboard walks only).
- Every CI e2e shard installs Chromium's headless shell and WebKit with `--with-deps`, and runs
  all three projects. On `main` the four shards take 4 to 6.5 minutes.
- The build box has no WebKit and can't download one, so the walks' WebKit runs happen only on
  GitHub (retros 284, 289, 292).
- `--with-deps` runs `apt-get update` first, and one third-party apt source on the runner image
  answering 403 failed a shard before any test ran (#489).

## Questions and answers

1. **Which specs run in WebKit?** Every `*-phone.spec.ts` and every Storyboard walk, on the
   iPhone 14 profile the walks already use (390 px, touch, WebKit). The specs without `-phone`
   are written for both widths and keep running in Chromium on the Pixel 7 and on desktop.
2. **Is it a new project?** No: the `iphone` project grows from the walks to the phone specs,
   so the Storyboard walks (#289 to #292) already reuse it and set nothing up themselves.
3. **When does CI run it?** **(call)** On `main`, every time, every spec of the project: the
   backstop. On a pull request, by blast radius, in its own `iphone` job beside the e2e shards:
   - a phone spec, its snapshot or a browser helper: those phone specs and walks, in WebKit too;
   - WebKit's own setup (`playwright.config.ts`, the lockfile and `package.json`, which pin
     Playwright and so its WebKit, and `ci.yml`): every spec of the project;
   - app code and the rest of the infrastructure: the Storyboard walks, as every PR did before;
   - docs, a unit test, `osv-scanner.toml`: nothing;
   - a file the rules don't know, or a diff that can't be read: everything.

   A change to the app would otherwise run all 90 phone specs a second time on nearly every PR.
   Chromium on the Pixel 7 still runs them all, the walks still meet WebKit, and `main` runs the
   whole WebKit project after every merge, so a Safari-only break is caught one merge late at
   worst. That is the trade the Owner's call for a judicious CI strategy asks for.
4. **What is the CI time bound?** **(call)** A pull request that picks no WebKit spec gains no
   time; one that picks a few gains one shard running beside the e2e shards. On `main` the
   `iphone` job runs in up to four shards in parallel with the e2e ones, and the whole run stays
   under 9 minutes (today about 6.5). The first full run on this ticket's PR measures it; the PR
   says what it took.
5. **How is WebKit provided without routing around the proxy?** On GitHub, Playwright
   downloads it from its own CDN, as it does Chromium, cached on the lockfile, now in a cache of
   its own per browser, so the e2e shards fetch only Chromium. Locally, `pnpm
   test:e2e:install` as before; a checkout without WebKit runs the rest and says so, outside CI.
6. **And the system libraries WebKit needs?** **(call)** From Ubuntu's apt, through
   `scripts/browser-install.ts`, which refreshes apt's lists, warns and goes on when a source
   fails (#489), asks Playwright which of the browser's packages are missing, installs only
   those, then installs the browser. A failing Ubuntu source still fails the job, at the install,
   with apt's own error. The e2e shards use it too, which closes #489.
7. **What about a spec that can't run in WebKit?** It is tagged `@chromium-only` with its reason,
   through `chromiumOnly(why)` from `e2e/engines.ts`, and the `iphone` project leaves tagged
   tests out. The reason is required, so a tag can't be added without one. A failure that is
   the test's (an assumption about one engine or one screen) is fixed in the test.
8. **Which reasons count?** **(call)** What WebKit can't do for the test, not what the app does
   wrong there: driving touch or a slow CPU through Chrome's DevTools protocol, a mouse wheel
   (mobile WebKit has none), clipboard permissions, Chromium's long-frame tracing, a test about a
   phone that isn't an iPhone, and the docs' pictures, drawn in Chromium on the Pixel 7. **(call)**
   A failure that is WebKit's and needs work of its own gets an issue, and its test's reason
   names it until that issue removes the tag: the Chromium run of the test is unchanged, and
   holding the whole project back for it would leave every other phone spec untested in WebKit.
   The first run found two, #509 (a section's address) and #510 (the plan meter's ticks).
   **(call)** The long-frame and layout-shift checks read nothing in WebKit, as the Storyboard
   walks already have it: the flows still run there, and motion is measured in Chromium.

9. **Does the local check change?** No. A pushed phone spec runs in every project the checkout
   has, so in WebKit too where WebKit is installed; the full project stays GitHub's.
10. **Which docs change?** CONTRIBUTING.md (how to run the iPhone project locally), ADR 0051 (the
    WebKit rule), the comments in `ci.yml` and `playwright.config.ts`, and the retro.
