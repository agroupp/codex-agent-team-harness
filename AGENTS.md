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

Then use the evidence to write the implementation steps in order.
One action is enough for a simple fix. Spell out dependencies for larger changes.
Give one Builder the plan, findings, editable files and acceptance checks.
If the plan no longer fits, investigate the gap and revise it.

Give a fresh Reviewer the request, checks, scope and change to review.
Keep the implementation plan out of the review.
Run the checks and report the result in this conversation.
