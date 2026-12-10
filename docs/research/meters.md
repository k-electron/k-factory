# Meters: how a server can read a Claude Code session's context fill and plan usage

Research for k-factory, December 2026, against Claude Code docs as of v2.1.341. Nothing was built and the real `claude` binary was not run. Claims carry a link to their primary source; anything inferred or not checked on a real host is marked **(inferred)** or **(unverified)**.

## Answer

| Meter                              | What k-factory can read                                                            | Recommended source                                                                                                                                                         | Confidence                                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Context fill**, per Session      | Tokens in context, the model's window, and a percentage of the auto-compact window | A `statusLine` command passed in the launch's `--settings`, which sends Claude Code's stdin JSON to the server. Read `context_window.*` from it                            | High. The fields are documented, and so is `--settings` taking any "Any file" key. The plumbing is **(unverified)** on the real host. |
| **Plan usage** (5-hour and weekly) | Percentage used and reset time for each window                                     | The same status line feed, `rate_limits.five_hour` and `rate_limits.seven_day`. Show the newest reading from any Session, since the limits are account-wide **(inferred)** | High for the fields. They exist only for Pro, Max and Ultra subscribers, and only after a Session's first API response.               |
| **Session cost** (estimate)        | Session's estimated USD, durations, lines changed                                  | Same feed, `cost.*`                                                                                                                                                        | High. It is computed client-side at list price.                                                                                       |
| Fallback for context               | Last assistant usage in the transcript                                             | Sum the input fields of the last `usage` object                                                                                                                            | Medium. The JSONL format is internal and changes between versions.                                                                    |

No hook carries live context fill or plan usage. OpenTelemetry carries token and cost counters, but no context or limit metric. The `/usage` data has a structured form only in headless and SDK runs.

## 1. Context window fill

**Status line input.** Claude Code runs the `statusLine` command with JSON on stdin and shows what it prints ([statusline](https://code.claude.com/docs/en/statusline)). The documented fields are:

- `model.id`, `model.display_name`
- `cwd`, `workspace.current_dir`, `project_dir`, `added_dirs`, `git_worktree`, `repo.{host,owner,name}`
- `cost.total_cost_usd`, `total_duration_ms`, `total_api_duration_ms`, `total_lines_added`, `total_lines_removed`
- `context_window.total_input_tokens`, `total_output_tokens`, `context_window_size`, `used_percentage`, `remaining_percentage`, and `current_usage.{input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens}`
- `exceeds_200k_tokens`, `fast_mode`, `effort.level`, `thinking.enabled`
- `rate_limits.five_hour.{used_percentage, resets_at}` and the same under `seven_day`. Behind a Claude apps gateway, also `rate_limits.spend_limit.*`
- `prompt_cache.*`
- `session_id`, `session_name`, `prompt_id`, `transcript_path`, `version`, `output_style.name`, `vim.mode`, `agent.name`, `pr.*`, `worktree.*`

**What the context fields mean.** `total_input_tokens` is input plus cache-creation plus cache-read tokens from the most recent API response ([context window fields](https://code.claude.com/docs/en/statusline#context-window-fields)). Since v2.1.336, `used_percentage` is that total as a share of the **auto-compact window**. Against the model's full window, compute `total_input_tokens * 100 / context_window_size` ([statusline](https://code.claude.com/docs/en/statusline#context-window-fields), [changelog 2.1.336](https://code.claude.com/docs/en/changelog)).

A few values can be empty:

- `current_usage` is `null` until the first response, and `null` or zeros after `/compact` until the next call.
- The percentages can be `null` early in a session.
- `exceeds_200k_tokens` is a fixed 200k threshold, whatever the window.

**When it runs.** The command runs at session start and on resume. It runs again on each new assistant message, when `/compact` finishes, on a permission-mode or vim change, and when a rate-limit window's `resets_at` or a warm cache's `expires_at` passes. Optionally it also runs every `refreshInterval` seconds (minimum 1). Updates are debounced at 300 ms, and a new run cancels an in-flight one. The status line stays blank until the folder is trusted. It is skipped under `allowManagedHooksOnly`, `disableAllHooks` or `--safe-mode` ([statusline](https://code.claude.com/docs/en/statusline#when-the-status-line-updates), [gates](https://code.claude.com/docs/en/settings-reference#status-line-and-file-suggestion-gates)).

**Per launch.** `statusLine` has scope "Any file" ([settings reference](https://code.claude.com/docs/en/settings-reference#statusline)). `--settings` applies any key except Managed and Global config keys and a few user keys, above the user, project and local files ([settings](https://code.claude.com/docs/en/settings#change-a-setting-for-one-session)). That puts it beside the hooks k-factory already passes. Objects override rather than merge, so **k-factory's `statusLine` would replace the Owner's own status line in that TUI** ([precedence](https://code.claude.com/docs/en/settings#settings-precedence)). One way to keep it: k-factory's command forwards stdin to the server, then runs the Owner's configured command on the same JSON and prints its output **(inferred)**.

**Transcript JSONL.** The format "is internal to Claude Code and changes between versions" ([sessions](https://code.claude.com/docs/en/sessions#where-transcripts-are-stored)). The API's `usage` object has `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` and `output_tokens`. Total input is the sum of the three input fields ([prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)). Assistant entries carry the API `message.usage`, so the sum on the last main-chain assistant entry gives context fill. That location is observed, not documented **(unverified)**. Skip sidechain entries.

**Window sizes.** Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.2 all have a 1M-token window ([models](https://platform.claude.com/docs/en/models/overview)). In Claude Code, these models run 1M natively with no `[1m]` suffix:

- Fable models
- Sonnet 5 and later
- Haiku 5.5
- Opus 4.7 and later

Opus 4.6 and Sonnet 4.6 reach 1M only as `…[1m]`, depending on plan. `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` holds a session at 200K ([model config](https://code.claude.com/docs/en/model-config#extended-context)). `context_window_size` in the status line is the authoritative number for the running session.

**Auto-compact.** On native-1M models the default `auto` window is 400K, and compaction runs at about 367K. `/autocompact 1M` compacts at about 967K. It can also be set with `--autocompact`, `autoCompactWindow`, per-model `modelSettings`, or `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, which wins. Resumed sessions already past 400K use 1M until they compact ([model config](https://code.claude.com/docs/en/model-config#compaction-near-400k-on-a-1m-model)). The effective window isn't a status line field. Only `used_percentage` reflects it.

**Hooks.** All hooks get `session_id`, `transcript_path` and `cwd`, but no token counts ([hooks](https://code.claude.com/docs/en/hooks#common-input-fields)). Some hooks carry partial numbers:

- `SessionStart` gets `model` when known. On `resume` or `fork`, it also gets `context_tokens` and `estimated_cache_write_usd` (v2.1.251+).
- `PreModelSwitch` gets `context_tokens`.
- `PreCompact` and `PostCompact` get only `trigger` (`manual` or `auto`), plus `custom_instructions` or `compact_summary`.

Those are snapshots at those moments, not a live meter. Still, a `PostCompact` or `SessionStart` with `source: "compact"` is a useful signal to reset the meter.

**`/context`.** It shows a colored grid by category, with suggestions and an over-limit warning ([commands](https://code.claude.com/docs/en/commands)). It reads higher than the status line, because it estimates messages added since the last response ([statusline](https://code.claude.com/docs/en/statusline#context-percentage-shows-unexpected-values)). There is no CLI flag for it. In the Agent SDK, `getContextUsage()` returns the same breakdown. Sending `/context` as a prompt attaches `context_usage`, with `total_tokens`, `raw_max_tokens`, `percentage` and `categories` ([SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript#sdkcontextusage)). That needs a separate SDK or `-p` process, not the TUI k-factory runs.

## 2. Plan usage (5-hour and weekly)

**`/usage`** (aliases `/cost` and `/stats`) shows the Session block and, for subscribers, plan usage bars, activity stats and a breakdown ([costs](https://code.claude.com/docs/en/costs#using-the-usage-command)). Claude Code fetches the bars from a plan-usage endpoint that rate-limits. When a fetch fails it shows last-known bars from the past 60 minutes ([costs](https://code.claude.com/docs/en/costs#when-the-usage-request-fails), [changelog](https://code.claude.com/docs/en/changelog)). The endpoint's address and auth are **not documented**, so k-factory should not call it.

**Machine-readable sources:**

- **Status line `rate_limits`** (added in v2.1.80). It appears only for claude.ai Pro, Max and Ultra subscribers, or behind a gateway spend limit, and only after the Session's first API response. Each window may be absent, and a window is dropped once its `resets_at` passes ([statusline](https://code.claude.com/docs/en/statusline#rate-limit-usage)). Team and Enterprise seats are not in that list, though their seats have the same two windows ([costs](https://code.claude.com/docs/en/costs#claude-for-teams-and-enterprise)) **(unverified)**.
- **SDK `/usage` as a prompt.** This returns `usage_report.rate_limits.limits[]` rows with `kind`, `group`, `percent`, `resets_at`, `severity` and `is_active`, plus `extra_usage`. The SDK reference marks the type experimental ([SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript#sdkusagereport)). It is richer than the status line, including model-scoped weekly rows, but needs a separate process.
- **SDK `rate_limit_event`.** It carries `status` (`allowed`, `allowed_warning` or `rejected`), `utilization` and `resetsAt`. It is emitted in SDK and stream-json runs ([SDK reference](https://code.claude.com/docs/en/agent-sdk/typescript#sdkratelimitevent)).
- **Events, not levels.**
  - The `StopFailure` hook with `error: "rate_limit"`.
  - The `Notification` hook types `quota_auto_resume_fired`, `quota_auto_resume_stale` and `quota_auto_resume_disabled` ([hooks](https://code.claude.com/docs/en/hooks)).

  These can flag "limited, resets later" in the UI.
- **OpenTelemetry.** Its metrics are `claude_code.token.usage` (by `type`: input, output, cacheRead, cacheCreation), `claude_code.cost.usage` and others. The `api_request` event carries per-request tokens and `cost_usd`. There is no context or plan-limit metric. The default metric export interval is 60 s ([monitoring](https://code.claude.com/docs/en/monitoring-usage)).
- **`~/.claude` files.**
  - `stats-cache.json` is documented only as "aggregated token and cost counts shown by `/usage`". Its format is not documented.
  - `usage-data/` holds `/insights` reports ([claude directory](https://code.claude.com/docs/en/claude-directory)).
  - No documented file holds the 5-hour or weekly percentages.

## 3. Headless flags

- `claude -p --output-format json` returns `total_cost_usd`, `usage` and per-model `modelUsage`. In the SDK types, `modelUsage` includes `contextWindow` and `maxOutputTokens` per model ([headless](https://code.claude.com/docs/en/headless), [cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [ModelUsage](https://code.claude.com/docs/en/agent-sdk/typescript#modelusage)).
- `stream-json` assistant messages carry per-message `usage`.
- `--max-budget-usd` caps estimated spend in print mode ([CLI reference](https://code.claude.com/docs/en/cli-reference)).

These describe a headless run, not the TUI Session.

## Open questions / not documented

- `--settings` carrying `statusLine` follows from the docs but is **unverified** on the host. So is whether the status line keeps running in a detached tmux pane, and while a permission prompt hides it.
- Whether `rate_limits` appears for Team and Enterprise seats.
- The effective auto-compact window as a number: the status line exposes only the percentage. Back-solving the window from `total_input_tokens / used_percentage` is **(inferred)**.
- Where in the JSONL the usage sits, and how compaction entries look: internal, may change.
- The plan-usage endpoint and the `stats-cache.json` format are undocumented.
- Status line `rate_limits` and `/usage` bars both come from the server, but whether they always agree isn't stated.
- Whether running `claude -p "/usage"` from the CLI yields `usage_report` in stream-json, and whether it costs plan usage. The SDK docs describe it, but the CLI behavior is **(unverified)**.

## Sources

- Status line: https://code.claude.com/docs/en/statusline
- Settings and precedence: https://code.claude.com/docs/en/settings, reference https://code.claude.com/docs/en/settings-reference
- CLI reference: https://code.claude.com/docs/en/cli-reference
- Model config (windows, auto-compact): https://code.claude.com/docs/en/model-config
- Context window: https://code.claude.com/docs/en/context-window
- Commands: https://code.claude.com/docs/en/commands
- Costs and `/usage`: https://code.claude.com/docs/en/costs
- Hooks: https://code.claude.com/docs/en/hooks
- Monitoring (OpenTelemetry): https://code.claude.com/docs/en/monitoring-usage
- Sessions (transcript format): https://code.claude.com/docs/en/sessions
- `~/.claude` directory: https://code.claude.com/docs/en/claude-directory
- Headless: https://code.claude.com/docs/en/headless
- Agent SDK TypeScript reference: https://code.claude.com/docs/en/agent-sdk/typescript, cost tracking https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Changelog (generated from anthropics/claude-code CHANGELOG.md): https://code.claude.com/docs/en/changelog
- API models overview: https://platform.claude.com/docs/en/models/overview
- API prompt caching (usage fields): https://platform.claude.com/docs/en/build-with-claude/prompt-caching
