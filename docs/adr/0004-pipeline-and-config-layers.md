# 4. One global Pipeline; Workspaces override Launch options

There is one Pipeline of Stages, editable in Settings: each Stage's name, prompt template,
Session policy and Launch options. A Workspace can override any Launch option of any Stage;
an unset override means the global value. Per-Workspace Stages and prompts are left for later,
as the owner asked.

A Session's Launch options are fixed when it starts. Editing the Pipeline or an override
never touches a running Session; it applies to the next Session opened.

The default Stages follow Matt Pocock's process (PRINCIPLES.md 4):

| Stage   | Prompt starts with          | Policy   | Model, effort, advisor |
| ------- | --------------------------- | -------- | ---------------------- |
| Grill   | `/grill-with-docs`          | fresh    | opus, high, off        |
| Spec    | `/to-spec`                  | continue | opus, high, off        |
| Tickets | `/to-tickets {{issue}}`     | continue | opus, high, off        |
| Build   | `/implement-spec {{issue}}` | fresh    | sonnet, high, opus     |
| Review  | `/code-review`              | fresh    | opus, high, off        |
| Done    | (nothing)                   | continue | opus, high, off        |

Moving an Idea does not fire anything by itself: the owner fires the Stage's Prompt, edited
or not, from the Idea.
