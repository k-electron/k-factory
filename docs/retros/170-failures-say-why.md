# Retro: #170, a failed action says why beside its control (PR #193)

**Went well**

- One small hook, `useAction`, gave every control the same busy, error and retry behaviour, and the ten e2e tests each fail one real request.
- Review found the per-field cases: Title, Notes and Issue each needed their own error, not one shared line.

**Went badly**

- An error nested inside the exited Session's Alert made two alerts match one query, so the terminal Close test failed for a layout reason, not a behaviour one.
- A probe comment went on the issue while testing the GitHub API. It was deleted at once, but it should never have been posted.

**Change**

- An error sits beside its control, never inside another Alert. API checks go against reads only, never a write to a real issue.

This retro is in #187's PR, the first one after the merge it covers.
