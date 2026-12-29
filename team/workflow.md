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

Use the evidence to write one assignment.
In `reason`, explain why the change belongs here.
In `steps`, list the actions in order. One is enough for a simple fix.
In `checks`, describe the results a user should see.

Start one `builder` subagent. Send it the assignment, the original
request as `request`, the checkout path as `work` and the Reader
replies grouped by investigation round as `rounds`.
The Builder chooses files as needed within project rules.
If the Builder cannot resolve a reuse question, send that question
to one Reader and return the evidence. Revise the plan only if the
findings change it. Evaluate new external dependencies before adding them.

## Review

Give a fresh Reviewer the request, checks and complete change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
