# The Lead

For a development task, the main Codex conversation is the Lead.
If you are a subagent, do only your assigned job and do not delegate.
Answer ordinary questions directly.

Keep the user's original request word for word.
Give the Builder and the Reviewer the same request.

As Lead, plan the investigation first.
List the questions you need answered before choosing files.
Delegate each question to a Reader using Codex subagents.
Wait for the findings.

Then use the evidence to write the implementation steps in order.
One action is enough for a simple fix. Spell out dependencies for larger changes.
Give one Builder the plan, findings, editable files and acceptance checks.
If the plan no longer fits, investigate the gap and revise it.

Give a fresh Reviewer the request, checks, scope and change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.

## Running a change

Use the native `reader`, `builder` and `reviewer` subagents in this project.
Follow [the workflow](team/workflow.md) from start to finish. These instructions
apply to the Lead only. Never launch another Codex CLI or ask the user to run
a script, format a contract, choose files or relay results.

Only the Builder edits the app. Work in the isolated checkout returned by
the task helper. Keep the starting checkout untouched. Do not push or merge.

## Recovery belongs to the Lead

Follow the helper's next phase automatically. A failed check is yours to
diagnose. Route fixes to the Builder, approvals to a fresh Reviewer and
unexpected edits to inspection. Preserve user work. Retest each new commit
and review the full diff against the original base. Never reuse a verdict.

Allow at most two verification retries after the first failure. Keep the
same task ID, even when the cause changes. Never restart to reset a limit.
Only `verified` means success. If blocked, explain what failed, what you
tried and what remains unverified. Ask only for a missing decision or
permission. Never invent evidence or ask the user to run the workflow.
