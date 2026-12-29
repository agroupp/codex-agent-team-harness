# Recover from a failed check

The Lead owns recovery. Keep the same task ID. Inspect the failure and
the diff. Never repeat a failed check unchanged. Never ask the user to
run a command or relay information between agents.

- On `build`, give the Builder the assignment, original checks and the
  failure output or blocking findings. For duplicated logic, include the
  Reviewer's evidence. A new file alone does not require replanning.
  For paths outside project policy, preserve user work and correct only
  task edits. Never broaden policy to pass. Run candidate on the revision.
- `review` after a missing, malformed or stale reply means obtain a fresh
  independent review. The helper issues a new review payload. It never turns
  a failed reply into approval. Every revision gets tests and review of the
  entire change from the original base.
- `inspect` means compare the checkout with the returned commit. Inspect
  staged, unstaged and untracked changes. If a clean descendant is known
  task work, run `node scripts/task.mjs recheck ID`. It checks ancestry and
  project restrictions before testing. If unrelated work appeared, keep it intact and run
  `node scripts/task.mjs isolate ID` to test the last known candidate in a
  separate checkout. Use the returned path from then on. Both routes require
  another independent review. Never reset, discard, stage or adopt someone
  else's changes. If overlapping edits require a product decision, pause and
  ask that one question.

Follow the returned phase in `team/workflow.md`. The helper enforces the
limits from `team/project.mjs`, including `maxVerificationRetries`. A new
commit, revised assignment or different error does not reset the count.
Never restart to bypass a limit. A nonzero helper exit is a hard stop.
Keep the work intact. Explain what failed, what you tried and what remains
unverified. Ask only for a decision or permission you need.
