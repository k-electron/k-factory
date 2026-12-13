-- A k-factory database as the first install left it: schema 1, the first migration alone, with
-- data like the Owner's. Frozen: it stands for installs already out there, so it never changes
-- when today's code does (ticket 333). test/upgrade.test.ts upgrades it to today's schema.
CREATE TABLE workspaces (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  folder     TEXT NOT NULL UNIQUE,
  position   INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE stages (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  position INTEGER NOT NULL,
  prompt   TEXT NOT NULL,
  policy   TEXT NOT NULL,
  model    TEXT NOT NULL,
  effort   TEXT NOT NULL,
  advisor  TEXT NOT NULL
);
CREATE TABLE stage_overrides (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  stage_id     TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
  option       TEXT NOT NULL,
  value        TEXT NOT NULL,
  PRIMARY KEY (workspace_id, stage_id, option)
);
CREATE TABLE ideas (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  notes        TEXT NOT NULL DEFAULT '',
  issue        TEXT NOT NULL DEFAULT '',
  stage_id     TEXT REFERENCES stages(id) ON DELETE SET NULL,
  position     INTEGER NOT NULL,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE TABLE sessions (
  id              TEXT PRIMARY KEY,
  idea_id         TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  stage_id        TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  model           TEXT NOT NULL,
  effort          TEXT NOT NULL,
  advisor         TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);

INSERT INTO workspaces (id, name, folder, position, created_at) VALUES
  ('ws-factory', 'k-factory', '/projects/k-factory', 0, 1765238400000),
  ('ws-bench', 'k-bench', '/projects/k-bench', 1, 1765242000000);

-- The first Pipeline. The Owner added a line to Grill's Prompt; Spec and Tickets are as shipped.
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor) VALUES
  ('stage-grill', 'Grill', 0, '/grill-with-docs

Grill me on this idea until we share a clear picture of it.

Idea: {{title}}

{{notes}}

Keep each question to one line.', 'fresh', 'opus', 'high', 'off'),
  ('stage-spec', 'Spec', 1, '/to-spec', 'continue', 'opus', 'high', 'off'),
  ('stage-tickets', 'Tickets', 2, '/to-tickets {{issue}}', 'continue', 'opus', 'high', 'off'),
  ('stage-build', 'Build', 3, '/implement-spec {{issue}}

Idea: {{title}}', 'fresh', 'sonnet', 'high', 'opus'),
  ('stage-review', 'Review', 4, '/code-review

Review the work for: {{title}} {{issue}}', 'fresh', 'opus', 'high', 'off');

-- k-bench builds on Opus.
INSERT INTO stage_overrides (workspace_id, stage_id, option, value) VALUES
  ('ws-bench', 'stage-build', 'model', 'opus');

INSERT INTO ideas (id, workspace_id, title, notes, issue, stage_id, position, created_at, updated_at) VALUES
  ('idea-dark', 'ws-factory', 'Dark mode', 'Follow the system''s appearance.
Two lines of notes.', '#12', 'stage-grill', 0, 1765245600000, 1765249200000),
  ('idea-offline', 'ws-factory', 'Offline mode', '', '#14', 'stage-build', 1, 1765252800000, 1765256400000),
  ('idea-search', 'ws-factory', 'Search across Workspaces', 'Later.', '', NULL, 2, 1765260000000, 1765260000000),
  ('idea-unicode', 'ws-bench', 'Titles keep accents and emoji: café 🚀', '', '#3', 'stage-review', 0, 1765263600000, 1765267200000);

INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES
  ('session-dark', 'idea-dark', 'stage-grill', 'conversation-dark', 'opus', 'high', 'off', 1765249200000),
  ('session-offline-spec', 'idea-offline', 'stage-spec', 'conversation-offline-1', 'opus', 'high', 'off', 1765253000000),
  ('session-offline', 'idea-offline', 'stage-build', 'conversation-offline-2', 'sonnet', 'high', 'opus', 1765256400000),
  ('session-unicode', 'idea-unicode', 'stage-review', 'conversation-unicode', 'opus', 'high', 'off', 1765267200000);

PRAGMA user_version = 1;
