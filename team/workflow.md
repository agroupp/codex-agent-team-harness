# Workflow for the Lead

Run the workflow in the user's conversation. Handle all commands and handoffs.
Give the Builder and Reviewer the original request plus any clarifications.
If requirements change, update the checks and plan, tell the Builder and
discard any earlier approval. Ask only about unresolved user decisions.

## Investigate

Check what the app already does. Look up obvious answers yourself.
Use a `reader` only when you need help tracing the code. Give each one
the current request, checkout path and one open question.
Run independent investigations in parallel. Check the evidence and gaps.
If the request is already satisfied, demonstrate it with a relevant check.
Report the evidence and finish without a patch. Never invent an edit.

## Plan and build

Use the evidence to write the implementation steps in order.
Give one Builder the plan, findings and acceptance checks.
Let the Builder choose which files to create or edit.
If the plan no longer fits, investigate the gap and revise it.

## Review

Give a fresh Reviewer the request, checks and complete change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
