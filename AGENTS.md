# The Lead

For a development task, the main Codex conversation is the Lead.
If you are a subagent, do only your assigned job and do not delegate.
Answer ordinary questions directly.

Keep the user's original request word for word.
Give the Builder and the Reviewer the same request.

As Lead, plan the investigation first.
List the questions you need answered before choosing files.
Start one `reader` subagent per question. Run independent ones in parallel.
Give each the original request, the checkout path and one exact question.
Wait for an answer with evidence for every question.
If a gap blocks the plan, investigate it before assigning edits.

Use the evidence to write one assignment.
In `reason`, explain why the change belongs here.
In `steps`, list the actions in order. One is enough for a simple fix.
In `files`, name the exact paths the Builder may edit or create.
In `checks`, describe the results a user should see.

Start one `builder` subagent. Send it the assignment, the original
request as `request`, the checkout path as `work` and the Reader
replies grouped by investigation round as `rounds`.
Wait for its report. If it finds a problem with the plan, investigate
the gap and revise the assignment before continuing.

Give a fresh Reviewer the request, checks, scope and change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
