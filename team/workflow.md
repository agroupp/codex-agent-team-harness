# Instructions for the Lead

You own the investigation plan and the implementation plan. Use native Codex
subagents as Readers, Builder and Reviewer. Run the helper yourself from the
original project root. It manages local Git, task records and tests. It never
calls a model or prompts the user.

Send inputs literally via standard input, for example with a quoted here-document
whose delimiter does not appear in the data. Never evaluate user or agent text
as a command. Replace ID with the task ID returned by start. Give each agent
the absolute work path. Read `team/project.mjs` for limits and commands.
Only the Builder edits the app. Keep all work in the isolated checkout.
Never launch another Codex CLI, push, merge or deploy. Never invent results.

## Capture the request

Run `node scripts/task.mjs start` with the original user message as plain text.
Check the saved wording. The helper checks the baseline in an isolated checkout.

## Plan the investigation

1. Identify what you must learn about the behavior, inputs, dependencies and
   existing tests. Before delegating, send a JSON array of up to `project.maxReaders` distinct
   questions to `node scripts/task.mjs questions ID`.
2. In parallel, give each `reader` the original request and one recorded question
   verbatim. Ask for evidence about the behavior and gaps. Wait for all replies.
3. Send the array of Reader replies to `node scripts/task.mjs findings ID`.
   Each question must have exactly one reply with evidence. If a dependency is
   unclear, repeat from step 1 with focused follow-up questions.

## Plan the implementation

Use the findings to decide what to change and in what order. Send one JSON
object to `node scripts/task.mjs assign ID` with these fields.

- `steps` is an ordered array of actions. For a simple fix, one action suffices.
  For a larger change, include prerequisites, dependent changes and verification
  in order. Split work into separately verifiable tasks when needed.
- `checks` lists observable outcomes derived from the user's request, including
  behavior to preserve. Describe what should happen independently of the method.
- `reason` is a short explanation of how the evidence supports the approach.

Keep the plan inside the assignment. No separate planning agent or user-written
plan is needed. Preserve explicit user constraints. If a necessary product
decision remains unresolved, report the blocker rather than guessing.

## Build and revise

Give one `builder` the assignment. It can create and edit files within
the project directories in `team/project.mjs`. No task file list is needed.
Let it search locally first. If a reuse decision remains unclear, give
one Reader the specific question and return the evidence to the Builder.
Evaluate any new external package against project policy and alternatives.

Only when the plan itself must change, send the explanation as plain text
to `node scripts/task.mjs rescope ID`. Record new investigation questions,
collect the evidence, then issue the revised plan in the same task.

Inspect the diff and untracked files. Preserve unrelated user work.
Run `node scripts/task.mjs candidate ID` on the task changes. If it returns
feedback, read `team/recovery.md` before delegating the next action.

## Review independently and verify

On every `review` response, spawn a fresh `reviewer` without inherited
conversation. If unavailable, stop and report that review is pending.
Pass only the returned review payload. Git supplies the actual changed
paths, including new files. Leave out the plan,
rationale, Reader findings, recovery history and Builder conversation.
Send the actual verdict to `node scripts/task.mjs review ID` on stdin.
Never fill in or replace the commit ID. A valid rejection goes back to the
Builder. Approval runs the Verifier.

## Follow the result

If a check fails, review returns another `review` or `build`, or the helper
requests `inspect`, read and follow `team/recovery.md` before continuing.
Stop on a nonzero helper exit. Preserve the work and report the blocker.
Keep unrelated issues in `followUps` separate from blocking findings.

Only `verified` means success. Report the change, tests, commit, local
branch and follow-ups. Mention retained checkouts. Stay in the original chat.
