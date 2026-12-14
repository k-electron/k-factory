# Grill: the roadmap dashboard runs from the repo on the Owner's Mac (ticket 532)

14 Dec 2026. Grilled with `/grill-with-docs` by an agent standing in for the Owner: every answer
below is the agent's, taken from the ticket and the rules added to it, PRINCIPLES.md (2, 10 and
11), ADR 0057, `docs/agents/builders.md` and the cloud scripts it ports. The calls the agent made
are marked **(call)**.

## The ticket's question

> Should the dashboard stay a dev tool page, or become a screen inside k-factory itself (then it
> follows the shadcn/ui rule, principle 11, and the design language)?

## Questions and answers

1. **A dev tool page or a screen in k-factory?** **(call)** A dev tool page. The dashboard shows
   k-factory's own roadmap: its order file, its `type:` and `phase:` labels, its handoff goal,
   its build boxes. ADR 0057 keeps exactly those out of the generic flow every other project
   runs, so putting them in the app would undo it. The ticket also places the scripts "under the
   repo's dev tooling (not the shipped app)". Not monumental: a dev page can become a screen
   later without losing anything.
2. **In what language?** **(call)** TypeScript run by the repo's own Node, as every other script
   in `scripts/`. The cloud scripts are Python, which a Mac doesn't ship and principle 10 doesn't
   allow installing globally. The port keeps their behaviour: on GitHub's data of 14 Dec, the
   ported generator wrote a document with the same content hash as `roadmap.py` (checked by hand
   before the first commit, since Python isn't part of CI).
3. **Where does the data go?** `.data/roadmap/` in the clone that runs it, which git ignores and
   uninstall deletes with the clone; `KF_ROADMAP_DIR` moves it.
4. **How does it read GitHub?** `gh api` GETs with the Owner's own sign-in, as the app does. No
   token is stored. **(call)** The cloud scripts' fallback to the search API and `curl`, for boxes
   without repo access, is dropped: the Mac has the sign-in. The order file falls back to the
   clone's `origin/main` when GitHub can't be read.
5. **Which box is the Mac?** **(call)** `main`, unless `KF_BOX` or `~/.kf-box` names another, so
   the Mac's dashboard works without a setup step. Its clones are the one the scripts run from
   and any k-factory clone in the home folder, two folders down.
6. **Split the ticket?** **(call)** Yes, three tickets under #532, each a pull request that runs
   on its own: #576 the generator and worktree scan (`pnpm roadmap`); #577 the page served over
   Tailscale only; #578 the refresh by itself on the Mac, the hooks, uninstall, the guide, and
   the shared-folder copy's removal once the Mac dashboard is up.
7. **What keeps it deterministic?** Every object's keys sorted as text, no clock in the content
   (only `checkedAt` and `changedAt` move), and sorts that keep equal items in their order. Tests
   pin the hash against the clock and against a change on GitHub.
8. **Keeping it in sync, and the view names?** From the rules added to the ticket: a merge or an
   order change shows within a few minutes, the repo copy becomes the only copy, the cloud
   dashboard keeps running until the Mac one is up, Roadmap is the default view and Workstreams
   the one once called Order. #577 and #578 carry them.
