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
Keep the same task branch and original base across revisions.
If new evidence requires different files, revise the plan first.
Pass it to `node scripts/verify.mjs rescope` on the same branch.
Never expand scope just to make a check pass.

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
On success, report the local branch, verified commit, test result
and separate follow-ups in this conversation.

## Recover from a failed check

The Lead owns recovery. Allow two retries after the first failure.
Keep one budget across causes, commits and plan changes. Never start
a new task to reset it. Never ask the user to run a command.

Read the failure and inspect the diff before choosing the next action.
- Failed tests: give the Builder the failing output and expected behavior.
- Missing, invalid or stale approval: get a fresh independent review.
- Unexpected path: have the Builder correct its own edits or investigate
  the dependency and revise the assignment with evidence.
- Local edits: preserve them. Separate known task changes from user work.
  Never discard or commit someone else's edits to get a clean checkout.

Fix the cause before retrying. Retest any new commit and get a fresh
review of the entire patch against the original base. Run check again
with the actual reply. Do not replay the same failing inputs.

After three failed checks, stop. Stop sooner if safe progress needs
a decision or permission. Leave the work intact. Say what failed,
what you tried and what remains unverified. Ask only for a decision
you cannot make from the request and the evidence.
