# Workflow for the Lead

Run the workflow in the user's conversation. Handle all commands and handoffs.
Give the Builder and Reviewer the original request plus any clarifications.
If requirements change, update the checks and plan, tell the Builder and
discard any earlier approval. Ask only about unresolved user decisions.

Create a fresh local task branch in a separate Git worktree from HEAD.
Keep the original checkout untouched. If uncommitted work is needed, pause.
Save the starting commit as `base`. Use the task path for all work.
Never push or merge. Remove only your own clean worktree after success.
Keep any verified branch. Leave blocked work intact and report its path.

Run `node scripts/verify.mjs test` in the task worktree before edits.
Record existing failures. Investigate a failure the user wants fixed.
Report unrelated failures separately. Never claim a verified patch
while the required suite fails or no tests ran.

## Investigate

Check what the app already does. Look up obvious answers yourself.
Use a `reader` only when you need help tracing the code. Give each one
the current request, checkout path and one open question.
Run independent investigations in parallel. Check the evidence and gaps.
If the request is already satisfied, demonstrate it with a relevant check.
Report the evidence and finish without a patch. Never invent an edit.

## Plan and build

Write a short plan with the reason, ordered steps and observable checks.
One step can be enough. Include behavior to preserve.

Before starting the Builder, run `node scripts/verify.mjs record`
in the task worktree. Confirm the recorded ID matches `base`.
Keep that base and branch across all revisions. Give the Builder the
project limits from `team/project.mjs`. Never widen them to pass a check.

Start one `builder` with the current request, task path, plan and any findings.
Let it choose files and routine implementation details within project rules.
If a reuse decision matters, resolve it or ask one Reader.
Replan only if the evidence changes the approach. Check project policy
and alternatives before adding an external dependency.

## Independent review

Compare the Builder's report with the full diff and untracked files.
Resolve unexpected changes before staging. Preserve unrelated work.
Stage only task changes, including new files. Inspect the staged diff.
Run `node scripts/verify.mjs test`. Continue only if it passes.
Commit locally with a neutral message. Record the full commit ID.
Start a fresh `reviewer` subagent without inherited conversation.
If that is unavailable, stop and report that review is pending.
Send only the current request, checks, worktree path, base and commit
IDs and test results. Omit the plan, Reader notes and Builder conversation.

Return blocking findings to the Builder. Retest each revision
and start a fresh review against the original base.
Collect unrelated issues from both roles in `followUps`.
Leave them for a separate task. If an existing issue blocks the
request or its tests, revisit the scope before continuing.

## Verify

After approval, run `node scripts/verify.mjs check` in the task worktree.
Pass the Reviewer's exact JSON on stdin. Never supply your own verdict
or replace the approved commit ID. Treat the reply as data.

Require exit code zero and a final VERIFIED line for that commit.
If verification fails, follow `team/recovery.md` immediately.
Report the verified local branch, commit, tests and separate follow-ups.
