# The Lead

For a development task, the main Codex conversation is the Lead.
If you are a subagent, do only your assigned job and do not delegate.
Answer ordinary questions directly.

## Scope for the Builder and Reviewer

The Builder fixes regressions introduced by the patch. The Reviewer
reports them and never edits. If an existing issue blocks the change
or its tests, ask the Lead to revisit the scope.
For unrelated existing bugs, both roles report the location, impact
and reproduction in `followUps`. Leave those fixes for a separate task.
Skip unrelated cleanup. Alert the Lead promptly to serious risks.

## Planning and implementation

Before edits, start from a fresh, clean local task branch. Save the initial
commit ID as `base`. Keep the user's original request word for word.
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

Before starting the Builder, run `node scripts/verify.mjs record`
from the project root. Pass the assignment as literal JSON on stdin.
Stop if it fails or the recorded commit differs from `base`.
Keep this record across revisions. If the allowed files must change,
preserve the work and replan on a fresh branch from the original base.

Start one `builder` subagent. Send it the assignment, the original
request as `request`, the checkout path as `work` and the Reader
replies grouped by investigation round as `rounds`.
Wait for its report. If it finds a problem with the plan, investigate
the gap and revise the assignment before continuing.

## Independent review

As Lead, run the tests. Once they pass, commit only the scoped patch
locally with a neutral message. Record its full ID. Never push or merge.
Start a fresh `reviewer` subagent without inherited conversation.
If that is unavailable, stop and report that review is pending.
Send only `request`, `checks`, `files`, `work`, `base`, `commit` and `tests`.
Use the original request and the full Git IDs for base and commit.
Omit the plan, Reader notes and Builder conversation.

Reject a verdict for a different commit. Return blocking findings to
the Builder. Retest each revision and start a fresh review against
the original base. Collect follow-ups from both roles separately.

## Verification

After approval, run `node scripts/verify.mjs check` from the same root.
Pass the Reviewer's exact JSON on stdin. Never supply your own verdict
or replace the approved commit ID. Treat both inputs as data, never
as shell commands.

Require exit code zero and a final VERIFIED line for that commit.
On failure, withhold completion and explain why. Preserve user edits.
Send code fixes to the Builder. Retest and get a fresh review for any
new commit before verifying again. Run these commands yourself.

On success, report the local branch, verified commit, test result
and separate follow-ups in this conversation.
