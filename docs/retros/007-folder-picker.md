# Retro: issue 7, pick a new Workspace's folder from the home folder's folders (PR #231)

_Backfilled on 13 Dec 2026 from the ticket, its PR and its commits (ticket 387); nothing here is remembered beyond that record._

**Went well**

- The New Workspace dialog browses the Host's folders under the Owner's home folder instead of
  taking a typed path (ADR 0042), phone first, with the API unchanged.
- Review caught a real race test-first: while a tapped folder loaded, the folder being left was
  still reported as picked, so a quick Create could act on it.

**Went badly**

- Two hard design-language misses reached review: a placeholder as the filter's only label
  (2.4), and a failed read showing the server's words alone in the page (3.10, caught by
  `test/callout.test.ts`).

**UX drift:** the design language gained 3.11, a Breadcrumb row and the full-screen phone note
on Dialog in the same PR.

**Did the docs drift?** No: ADR 0042 and the design language changed with it.

**Change**

- Check the design language's field and failure rules before review, not in it.
