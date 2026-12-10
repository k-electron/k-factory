# Retro: #128, list rows from shadcn's Item (PR #129)

**Went well**

- With the registry open, the audit compared every file under `components/ui` with what shadcn ships, so the remaining hand-built pieces each have a written reason in #128.
- The e2e tests counted rows by their role, so swapping the markup underneath left them passing.

**Went badly**

- The first version overrode Item's padding and layout in each list, so two lists carried the same long class string and Item did little. Both reviewers found it; a shared `ListRow` fixed it.
- The retro for #52 went into this PR, which has nothing to do with it.

**Change**

- When a shadcn component needs the same overrides in two places, wrap it once before using it a second time, and write the retro in the PR that follows the merge it is about, saying so in the body.
