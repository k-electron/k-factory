# Retro: ticket 577, the roadmap dashboard page served from the repo over the tailnet (this PR)

**Went well**

- The page was ported, not rewritten: the cloud page's views, names and wording stay, and only
  how it reads its data changed. Screenshots of all nine views on a phone and a desktop, before
  and after the lint changes, matched apart from the minutes-ago text.
- The server is small enough to test whole: loopback only, a fixed list of paths, reads only.

**Went badly**

- The first copy kept the page's script and styles inline, and Biome lints HTML, so it failed
  with 65 findings. Moving them into `dashboard.js` and `dashboard.css` cleared most of them and
  let the policy forbid inline scripts; the CSS reordering needed `:where([open])` to keep each
  open state after its base rule. Biome's unsafe fix also dropped the `!important` from the
  reduced-motion rule, which would have let animations run; it went back with the same
  `biome-ignore` reason the app's CSS gives.

**What review found** (two passes, one after the other, each from a fresh read of the diff)

- Standards: no route decodes its path, so `..` and `%2e%2e` reach nothing; `Object.hasOwn`
  keeps `/__proto__` and `/constructor` from matching; the font comes from the repo's own
  Geist, not Google Fonts. Tests for both.
- Spec: loopback only, its own tailnet port that never takes over another entry, the same views
  with Roadmap first and Workstreams named, the stale line past 10 minutes, server tests.

**UX drift:** none against the cloud page; it is the same page. The note at the foot says the
data is read with the Owner's own sign-in, and the stale line says how to refresh by hand.

**Way through:** no step changes.

**Did the docs drift?** CONTRIBUTING says how to serve and publish it, and the builders guide
names the views. Opening it from the phone, and the refresh by itself, go in the guide with #578.

**Change**

- Before porting a page into the repo, run the repo's linter on it first: it decides whether
  the script stays inline.
