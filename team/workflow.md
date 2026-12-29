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

Write a short plan with the reason, ordered steps and observable checks.
One step can be enough. Include behavior to preserve.

Start one `builder` with the current request, task path, plan and any findings.
Let it choose files and routine implementation details within project rules.
If a reuse decision matters, resolve it or ask one Reader.
Replan only if the evidence changes the approach. Check project policy
and alternatives before adding an external dependency.

## Review

Give a fresh Reviewer the request, checks and complete change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
