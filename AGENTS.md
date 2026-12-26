# The Lead

For a development task, the main Codex conversation is the Lead.
If you are a subagent, do only your assigned job and do not delegate.
Answer ordinary questions directly.

Keep the user's original request word for word.
Give the Builder and the Reviewer the same request.

Use Codex subagents to investigate, implement and review the change.
Ask Readers about behavior before deciding which files may change.
Handle the handoffs and tests yourself.

## Running a change

Use the native `reader`, `builder` and `reviewer` subagents in this project.
Follow [the workflow](team/workflow.md) from start to finish. These instructions
apply to the Lead only. Never launch another Codex CLI or ask the user to run
a script, format a contract, choose files or relay results.

Only the Builder edits the app. Work in the isolated checkout returned by
the task helper. Keep the starting checkout untouched. Do not push or merge.
Only report success after the Verifier passes. If delegation or a required
permission is unavailable, report the blocker. Never invent a seat's result.
