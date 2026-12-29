# Workflow for the Lead

Give the Builder and the Reviewer the same original request.
Run the workflow yourself in the conversation where the user asked.
Never ask the user to run commands or relay agent replies.

## Investigate

List the questions you need answered before planning the change.
Delegate each question to a Reader using Codex subagents.
Wait for the findings.

## Plan and build

Use the evidence to write the implementation steps in order.
Give one Builder the plan, findings and acceptance checks.
Let the Builder choose which files to create or edit.
If the plan no longer fits, investigate the gap and revise it.

## Review

Give a fresh Reviewer the request, checks and complete change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
