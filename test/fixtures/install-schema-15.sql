-- A k-factory database at schema 15, the oldest this version upgrades (ticket 744), with data like
-- the Owner's: the first install's database, carried there by the Pipeline upgrades since
-- dropped. Frozen: it stands for an install at that schema, so it never changes when today's
-- code does (ticket 333). test/upgrade.test.ts upgrades it to today's schema.
CREATE TABLE workspaces (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  folder     TEXT NOT NULL UNIQUE,
  position   INTEGER NOT NULL,
  created_at INTEGER NOT NULL
, synced_at INTEGER, sync_error TEXT NOT NULL DEFAULT '', local_only INTEGER NOT NULL DEFAULT 0);
CREATE TABLE stages (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  position INTEGER NOT NULL,
  prompt   TEXT NOT NULL,
  policy   TEXT NOT NULL,
  model    TEXT NOT NULL,
  effort   TEXT NOT NULL,
  advisor  TEXT NOT NULL
, return_prompt TEXT NOT NULL DEFAULT '');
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
, issue_error TEXT NOT NULL DEFAULT '', done_at INTEGER, flow_id TEXT, read_title TEXT, read_body TEXT, read_stage TEXT, read_state TEXT, unknown_stage TEXT NOT NULL DEFAULT '', not_applied TEXT NOT NULL DEFAULT '[]', tickets TEXT NOT NULL DEFAULT '[]', parent_id TEXT, children TEXT NOT NULL DEFAULT '{"done":0,"total":0}', waiting_on TEXT NOT NULL DEFAULT '[]', link_error TEXT NOT NULL DEFAULT '');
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
CREATE TABLE moves (
    id            TEXT PRIMARY KEY,
    idea_id       TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    from_stage_id TEXT,
    to_stage_id   TEXT,
    created_at    INTEGER NOT NULL
  , from_done INTEGER NOT NULL DEFAULT 0, to_done INTEGER NOT NULL DEFAULT 0, route_name TEXT NOT NULL DEFAULT '', not_planned INTEGER NOT NULL DEFAULT 0);
CREATE INDEX moves_idea ON moves(idea_id);
CREATE TABLE session_opens (
    id         TEXT PRIMARY KEY,
    idea_id    TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    stage_id   TEXT NOT NULL,
    carried_on INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
CREATE INDEX session_opens_idea ON session_opens(idea_id);
CREATE TABLE routes (
    id          TEXT PRIMARY KEY,
    stage_id    TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    to_stage_id TEXT REFERENCES stages(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL
  );
CREATE INDEX routes_stage ON routes(stage_id);
CREATE TABLE flows (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    color    TEXT NOT NULL,
    position INTEGER NOT NULL
  );
CREATE TABLE flow_stages (
    flow_id  TEXT NOT NULL REFERENCES flows(id) ON DELETE CASCADE,
    stage_id TEXT NOT NULL REFERENCES stages(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (flow_id, stage_id)
  );
INSERT INTO workspaces (id, name, folder, position, created_at, synced_at, sync_error, local_only) VALUES ('ws-factory', 'k-factory', '/projects/k-factory', 0, 1765238400000, NULL, '', 0);
INSERT INTO workspaces (id, name, folder, position, created_at, synced_at, sync_error, local_only) VALUES ('ws-bench', 'k-bench', '/projects/k-bench', 1, 1765242000000, NULL, '', 0);
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('stage-grill', 'Grill', 0, '/grill-with-docs

Grill me on this idea until we share a clear picture of it.

Idea: {{title}}

{{notes}}

Keep each question to one line.', 'continue', 'opus', 'high', 'off', '/grill-with-docs

We''re back on this Idea. Read what''s new on {{issue}} since we last talked, such as a prototype''s verdict, research findings, a map or a spec draft, then carry on grilling me with it in mind until we share a clear picture of it.

Idea: {{title}}');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('stage-spec', 'Spec', 6, '/to-spec

Write the spec into {{issue}}: edit that Issue rather than opening a new one.', 'continue', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('stage-tickets', 'Tickets', 7, '/to-tickets {{issue}}

Open the tickets as sub-issues of {{issue}}.', 'continue', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('stage-build', 'Build', 8, '/implement-spec {{issue}}

Idea: {{title}}', 'fresh', 'sonnet', 'high', 'opus', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('stage-review', 'Review', 10, 'Walk me through the pull request for {{title}} {{issue}} and what the code review found. Fix what I ask for, then write the PR body with /pr.', 'continue', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('d8db306b-6512-44eb-a477-3898e0cee640', 'Wayfind', 2, '/wayfinder {{issue}}

Resolve the map''s next ticket: one decision.

Idea: {{title}}', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('906e9282-2651-40a0-823a-37bafe9abc7f', 'Prototype', 3, '/prototype

Idea: {{title}} {{issue}}

{{notes}}

Write the verdict to {{issue}} and keep the prototype''s code on a prototype/ branch, out of main.', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('8bc23b26-8377-451d-a318-d7552d7e732b', 'Retro', 11, '/retro

Look back on the work for {{title}} {{issue}}.', 'continue', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('fc198710-3986-4d0c-9225-c265cff09295', 'Diagnose', 13, '/diagnosing-bugs

Bug: {{title}} {{issue}}

{{notes}}', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('5325d1a2-b2d2-4698-8705-4f6e37f62aa8', 'Chart', 1, '/wayfinder {{issue}}

Chart the map for this Idea: the decisions between it and a spec, one ticket each.

Idea: {{title}}

{{notes}}', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('9655e574-576b-4ec2-9720-24948f702ed6', 'Research', 4, '/research

Question: {{title}} {{issue}}

{{notes}}

Link the findings from {{issue}}.', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('ea0a5ec7-314d-4213-9581-457a71484d24', 'Decide', 5, '/grill-with-docs

Grill me on one decision from the map until it''s made, then write the decision and why to {{issue}}.

Decision: {{title}}

{{notes}}', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('d5977cbf-64dd-4d45-9c2e-a6ed72452aa4', 'Triage', 12, '/triage {{issue}}

Idea: {{title}}

{{notes}}', 'fresh', 'opus', 'high', 'off', '');
INSERT INTO stages (id, name, position, prompt, policy, model, effort, advisor, return_prompt) VALUES ('66c15da9-68b6-468d-b8c6-0860e42f953c', 'Implement', 9, '/implement {{issue}}

Idea: {{title}}', 'fresh', 'sonnet', 'high', 'opus', '');
INSERT INTO stage_overrides (workspace_id, stage_id, option, value) VALUES ('ws-bench', 'stage-build', 'model', 'opus');
INSERT INTO ideas (id, workspace_id, title, notes, issue, stage_id, position, created_at, updated_at, issue_error, done_at, flow_id, read_title, read_body, read_stage, read_state, unknown_stage, not_applied, tickets, parent_id, children, waiting_on, link_error) VALUES ('idea-dark', 'ws-factory', 'Dark mode', 'Follow the system''s appearance.
Two lines of notes.', '#12', 'stage-grill', 0, 1765245600000, 1765249200000, '', NULL, 'ead75406-6524-4bd5-ab4f-58fd9b101b9d', NULL, NULL, NULL, NULL, '', '[]', '[]', NULL, '{"done":0,"total":0}', '[]', '');
INSERT INTO ideas (id, workspace_id, title, notes, issue, stage_id, position, created_at, updated_at, issue_error, done_at, flow_id, read_title, read_body, read_stage, read_state, unknown_stage, not_applied, tickets, parent_id, children, waiting_on, link_error) VALUES ('idea-offline', 'ws-factory', 'Offline mode', '', '#14', 'stage-build', 1, 1765252800000, 1765256400000, '', NULL, 'ead75406-6524-4bd5-ab4f-58fd9b101b9d', NULL, NULL, NULL, NULL, '', '[]', '[]', NULL, '{"done":0,"total":0}', '[]', '');
INSERT INTO ideas (id, workspace_id, title, notes, issue, stage_id, position, created_at, updated_at, issue_error, done_at, flow_id, read_title, read_body, read_stage, read_state, unknown_stage, not_applied, tickets, parent_id, children, waiting_on, link_error) VALUES ('idea-search', 'ws-factory', 'Search across Workspaces', 'Later.', '', NULL, 2, 1765260000000, 1765260000000, '', NULL, NULL, NULL, NULL, NULL, NULL, '', '[]', '[]', NULL, '{"done":0,"total":0}', '[]', '');
INSERT INTO ideas (id, workspace_id, title, notes, issue, stage_id, position, created_at, updated_at, issue_error, done_at, flow_id, read_title, read_body, read_stage, read_state, unknown_stage, not_applied, tickets, parent_id, children, waiting_on, link_error) VALUES ('idea-unicode', 'ws-bench', 'Titles keep accents and emoji: café 🚀', '', '#3', 'stage-review', 0, 1765263600000, 1765267200000, '', NULL, 'ead75406-6524-4bd5-ab4f-58fd9b101b9d', NULL, NULL, NULL, NULL, '', '[]', '[]', NULL, '{"done":0,"total":0}', '[]', '');
INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES ('session-dark', 'idea-dark', 'stage-grill', 'conversation-dark', 'opus', 'high', 'off', 1765249200000);
INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES ('session-offline-spec', 'idea-offline', 'stage-spec', 'conversation-offline-1', 'opus', 'high', 'off', 1765253000000);
INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES ('session-offline', 'idea-offline', 'stage-build', 'conversation-offline-2', 'sonnet', 'high', 'opus', 1765256400000);
INSERT INTO sessions (id, idea_id, stage_id, conversation_id, model, effort, advisor, created_at) VALUES ('session-unicode', 'idea-unicode', 'stage-review', 'conversation-unicode', 'opus', 'high', 'off', 1765267200000);
INSERT INTO session_opens (id, idea_id, session_id, stage_id, carried_on, created_at) VALUES ('session-dark', 'idea-dark', 'session-dark', 'stage-grill', 0, 1765249200000);
INSERT INTO session_opens (id, idea_id, session_id, stage_id, carried_on, created_at) VALUES ('session-offline-spec', 'idea-offline', 'session-offline-spec', 'stage-spec', 0, 1765253000000);
INSERT INTO session_opens (id, idea_id, session_id, stage_id, carried_on, created_at) VALUES ('session-offline', 'idea-offline', 'session-offline', 'stage-build', 0, 1765256400000);
INSERT INTO session_opens (id, idea_id, session_id, stage_id, carried_on, created_at) VALUES ('session-unicode', 'idea-unicode', 'session-unicode', 'stage-review', 0, 1765267200000);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('8079125a-56d6-4a07-8985-4f4f0a9b31c3', 'stage-grill', '', 'stage-spec', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('c468f3ed-ae77-4d08-baa8-792f5f4e6a2f', 'stage-grill', 'Needs a prototype', '906e9282-2651-40a0-823a-37bafe9abc7f', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('3c2e0b20-85a2-45de-ad22-12fa40ff2e41', 'stage-grill', 'Too big: chart a map', '5325d1a2-b2d2-4698-8705-4f6e37f62aa8', 2);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('e8b1b0ac-b876-432b-816a-0e10f9aefe27', 'stage-grill', 'Small: build it now', '66c15da9-68b6-468d-b8c6-0860e42f953c', 3);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('fac7fd9b-9d73-4cab-95e4-23d1cd61c2dc', 'd8db306b-6512-44eb-a477-3898e0cee640', 'Way is clear', 'stage-spec', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('fa259941-951a-48eb-8396-6d457b9e69c3', 'd8db306b-6512-44eb-a477-3898e0cee640', 'Turned out small', '66c15da9-68b6-468d-b8c6-0860e42f953c', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('4ffef647-396d-40e7-8156-665852f6f474', '906e9282-2651-40a0-823a-37bafe9abc7f', 'Answered', 'stage-grill', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('53850273-df42-46c2-942c-22be31d6bf0e', 'stage-spec', '', 'stage-tickets', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('cf6d6697-79b2-453a-97e3-b7d86125dcfe', 'stage-spec', 'Needs more grilling', 'stage-grill', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('e73f69bc-cd4c-4cfa-93da-768adf1bb26b', 'stage-tickets', '', 'stage-build', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('08b53e0a-e08d-4c0b-b6ae-0728e2c5d3aa', 'stage-build', '', 'stage-review', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('166336e3-6e05-4044-a43d-47b188c8c985', 'stage-review', 'Merged', '8bc23b26-8377-451d-a318-d7552d7e732b', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('4683f362-1152-486e-8622-6a95224f1a77', 'stage-review', 'Changes requested', 'stage-build', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('39431270-24cd-4a8e-a20f-1a5cbd5c6308', '8bc23b26-8377-451d-a318-d7552d7e732b', '', NULL, 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('c30d72f1-ad0d-4c9b-8e8e-044785c1fd2c', 'fc198710-3986-4d0c-9225-c265cff09295', 'Fixed', 'stage-review', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('87a09d75-163f-49ed-9c77-60e05a18414b', 'fc198710-3986-4d0c-9225-c265cff09295', 'Needs a bigger change', 'stage-grill', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('ff383b43-06cd-48fe-8800-1f914e8b5c3b', '5325d1a2-b2d2-4698-8705-4f6e37f62aa8', '', 'd8db306b-6512-44eb-a477-3898e0cee640', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('4b483f2d-806e-408a-8177-6c08119bdb4d', '5325d1a2-b2d2-4698-8705-4f6e37f62aa8', 'No fog: grill it', 'stage-grill', 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('95bf6ce5-e006-4924-ace2-a0bd1f23de99', '9655e574-576b-4ec2-9720-24948f702ed6', '', NULL, 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('7773a409-bf6f-43ac-be31-f7b786d8ea64', 'ea0a5ec7-314d-4213-9581-457a71484d24', 'Decided', NULL, 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('be9fa91a-14cb-4d25-9ce5-d561717a4e7b', 'd5977cbf-64dd-4d45-9c2e-a6ed72452aa4', 'Ready for an agent', '66c15da9-68b6-468d-b8c6-0860e42f953c', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('12180a3c-582f-492c-87fe-d645574d7f37', 'd5977cbf-64dd-4d45-9c2e-a6ed72452aa4', 'Won''t fix', NULL, 1);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('b1a04279-4e32-4c42-9b39-3d2bb130060a', '66c15da9-68b6-468d-b8c6-0860e42f953c', '', 'stage-review', 0);
INSERT INTO routes (id, stage_id, name, to_stage_id, position) VALUES ('540ff078-aeb6-4bcc-99d7-143976c8a7bd', 'stage-review', 'Changes requested', '66c15da9-68b6-468d-b8c6-0860e42f953c', 2);
INSERT INTO flows (id, name, color, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'Grill', 'blue', 0);
INSERT INTO flows (id, name, color, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'Wayfinder', 'purple', 2);
INSERT INTO flows (id, name, color, position) VALUES ('9e47016e-814a-4bb2-b775-bcde8d18cf20', 'Triage', 'amber', 3);
INSERT INTO flows (id, name, color, position) VALUES ('1b354aa5-544e-4b27-b74a-b14a51bcd6b6', 'Diagnose', 'red', 4);
INSERT INTO flows (id, name, color, position) VALUES ('fa17cae1-3144-4383-807f-88d6add3a712', 'Prototype', 'green', 5);
INSERT INTO flows (id, name, color, position) VALUES ('e53c5935-88a5-43ad-a7c0-3fc79b9825f1', 'Research', 'teal', 6);
INSERT INTO flows (id, name, color, position) VALUES ('d3c5713a-38bb-4821-971f-3c23e3fc7e36', 'Decide', 'pink', 7);
INSERT INTO flows (id, name, color, position) VALUES ('f7155dbc-e132-4537-aa50-a0d3b2d563c1', 'Small', 'sky', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'stage-grill', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'stage-spec', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'stage-tickets', 2);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'stage-build', 3);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', 'stage-review', 4);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('ead75406-6524-4bd5-ab4f-58fd9b101b9d', '8bc23b26-8377-451d-a318-d7552d7e732b', 5);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('f7155dbc-e132-4537-aa50-a0d3b2d563c1', 'stage-grill', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('f7155dbc-e132-4537-aa50-a0d3b2d563c1', '66c15da9-68b6-468d-b8c6-0860e42f953c', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('f7155dbc-e132-4537-aa50-a0d3b2d563c1', 'stage-review', 2);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('f7155dbc-e132-4537-aa50-a0d3b2d563c1', '8bc23b26-8377-451d-a318-d7552d7e732b', 3);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', '5325d1a2-b2d2-4698-8705-4f6e37f62aa8', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'd8db306b-6512-44eb-a477-3898e0cee640', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'stage-spec', 2);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'stage-tickets', 3);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'stage-build', 4);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', 'stage-review', 5);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('644ba21f-57f4-4e0c-a84e-7623ab9f31e5', '8bc23b26-8377-451d-a318-d7552d7e732b', 6);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('9e47016e-814a-4bb2-b775-bcde8d18cf20', 'd5977cbf-64dd-4d45-9c2e-a6ed72452aa4', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('9e47016e-814a-4bb2-b775-bcde8d18cf20', '66c15da9-68b6-468d-b8c6-0860e42f953c', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('9e47016e-814a-4bb2-b775-bcde8d18cf20', 'stage-review', 2);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('9e47016e-814a-4bb2-b775-bcde8d18cf20', '8bc23b26-8377-451d-a318-d7552d7e732b', 3);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('1b354aa5-544e-4b27-b74a-b14a51bcd6b6', 'fc198710-3986-4d0c-9225-c265cff09295', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('1b354aa5-544e-4b27-b74a-b14a51bcd6b6', 'stage-review', 1);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('1b354aa5-544e-4b27-b74a-b14a51bcd6b6', '8bc23b26-8377-451d-a318-d7552d7e732b', 2);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('fa17cae1-3144-4383-807f-88d6add3a712', '906e9282-2651-40a0-823a-37bafe9abc7f', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('e53c5935-88a5-43ad-a7c0-3fc79b9825f1', '9655e574-576b-4ec2-9720-24948f702ed6', 0);
INSERT INTO flow_stages (flow_id, stage_id, position) VALUES ('d3c5713a-38bb-4821-971f-3c23e3fc7e36', 'ea0a5ec7-314d-4213-9581-457a71484d24', 0);
PRAGMA user_version = 15;
