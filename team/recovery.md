# When a check fails

The Lead owns recovery. Preserve user edits. Read the failure and
inspect the diff before retrying. Never repeat a failed check unchanged.
If you cannot proceed safely, explain what remains unverified.
Ask the user only for a decision or permission you need.

## Decide what to do next

Use the retries left reported by the Verifier. If none remain, stop.
Preserve the task branch and its record across fixes and replanning.
Never start a new task to reset the limit.

- Give failing test output and expected behavior to the Builder.
- For a missing, invalid or stale verdict, get a fresh independent review.
- Return unrelated edits or duplicated rules to the Builder with evidence.
  A new file alone is no reason to redo the plan.
- Preserve unrelated local work. Never discard or commit someone else's
  edits to get a clean checkout. Ask if the changes conflict.

Fix the cause before retrying. Retest every new commit and get a fresh
review of the entire patch against the original base. Run `check` again
with the actual reply. If blocked, explain the failure, what you tried
and what remains unverified. Never ask the user to run a command.
