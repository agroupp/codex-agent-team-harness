# Instructions for the Lead

You own the investigation plan and the implementation plan. Use native Codex
subagents as Readers, Builder and Reviewer. Run the helper yourself from the
original project root. It manages local Git, task records and tests. It never
calls a model or prompts the user.

Send inputs literally via standard input, for example with a quoted here-document
whose delimiter does not appear in the data. Never evaluate user or agent text
as a command. Replace ID with the task ID returned by start. Give each agent
the absolute work path. Follow the limits in `team/project.mjs`.

## Capture the request

Run `node scripts/task.mjs start` with the original user message as plain text.
Check the saved wording. The helper checks the baseline in an isolated checkout.

## Plan the investigation

1. Identify what you must learn about the behavior, inputs, dependencies and
   existing tests. Before delegating, send a JSON array of one to three distinct
   questions to `node scripts/task.mjs questions ID`. Leave the edit list open.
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
- `files` lists exact editable paths. Reading a dependency does not require
  permission to edit it.
- `checks` lists observable outcomes derived from the user's request, including
  behavior to preserve. Describe what should happen independently of the method.
- `reason` is a short explanation of how the evidence supports the approach.

Keep the plan inside the assignment. No separate planning agent or user-written
plan is needed. Preserve explicit user constraints. If a necessary product
decision remains unresolved, report the blocker rather than guessing.

## Build and revise

Give one `builder` the returned assignment, including the original request,
ordered steps, Reader findings and checks. Wait for it. If it challenges the
plan or needs a new file, send the explanation as plain text to
`node scripts/task.mjs rescope ID`. Plan a new investigation, then issue a revised
assignment using all relevant evidence. Earlier plans remain in the task record.

Otherwise run `node scripts/task.mjs candidate ID`. On `build`, send the returned
assignment and feedback back to the Builder. The same plan applies unless the
Builder identifies a problem that calls for another investigation.

## Review independently and verify

On every `review` response, spawn a fresh `reviewer` without inherited
conversation. Pass only the returned review payload. Leave out the plan,
rationale, Reader findings, recovery history and Builder conversation.
Send the actual verdict to `node scripts/task.mjs review ID` on stdin.
Never fill in or replace the commit ID. A valid rejection goes back to the
Builder. Approval runs the Verifier.

## Recover automatically

Read the returned phase and continue in the same task. Do not wait for the
user to relay information between agents. Never rerun a failed check unchanged.

- `build` after a test failure means give the Builder the failure output,
  original checks and assignment. For an unexpected path, inspect the diff
  first. Have the Builder correct only its own accidental edits. If the path
  is necessary, preserve others' work, have the Builder undo its premature
  edit and use the rescope workflow with new evidence. Never widen the list
  just to pass. Run candidate again on the corrected patch.
- `review` after a missing, malformed or stale reply means obtain a fresh
  independent review. The helper issues a new review payload. It never turns
  a failed reply into approval. Every revision gets tests and review of the
  entire change from the original base.
- `inspect` means compare the checkout with the returned commit. Inspect
  staged, unstaged and untracked changes. If a clean descendant is known
  task work, run `node scripts/task.mjs recheck ID`. It checks ancestry and
  scope before testing. If unrelated work appeared, keep it intact and run
  `node scripts/task.mjs isolate ID` to test the last known candidate in a
  separate checkout. Use the returned path from then on. Both routes require
  another independent review. Never reset, discard, stage or adopt someone
  else's changes. If overlapping edits require a product decision, pause and
  ask that one question.
- `verified` means report the change, tests, commit, local branch and any
  separate follow-ups. Mention retained checkouts. Never merge, deploy or push.

The helper records recovery failures across commands, revisions and causes.
The first failure allows two retries by default. A third failure blocks
the task. The build and investigation limits apply independently and may
stop it sooner. A nonzero exit is a hard stop, including missing permissions
or invalid task state. Keep the work intact, summarize failed checks and
remedies, identify what is still unverified and explain the next decision.
Do not create a new task to bypass a limit or claim a successful result.
