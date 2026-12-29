# Workflow for the Lead

Give the Builder and the Reviewer the same original request.
Run the workflow yourself in the conversation where the user asked.
Never ask the user to run commands or relay agent replies.

## Investigate

List the questions you need answered before planning the change.
Start one `reader` subagent per question. Run independent ones in parallel.
Give each the original request, the checkout path and one exact question.
Wait for an answer with evidence for every question.
If a gap blocks the plan, investigate it before assigning edits.

## Plan and build

Use the evidence to write the implementation steps in order.
Give one Builder the plan, findings and acceptance checks.
Let the Builder choose which files to create or edit.
If the plan no longer fits, investigate the gap and revise it.

## Review

Give a fresh Reviewer the request, checks and complete change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
