# Recover from a failed check

The Lead owns recovery. Keep the same task ID. Inspect the failure and
the diff. Never repeat a failed check unchanged. Never ask the user to
run a command or relay information between agents.

- On `build`, give the Builder the assignment, original checks and the
  failure output or blocking findings. For an unexpected path, inspect the diff
  first. Have the Builder correct only its own accidental edits. If the path
  is necessary, preserve others' work, have the Builder undo its premature
  edit and use the rescope workflow with new evidence. Never widen the list
  just to pass. Run candidate again on the corrected patch.
- `review` after a missing, malformed or stale reply means obtain a fresh
  independent review. The helper issues a new review payload. It never turns
  a failed reply into approval. Every revision gets tests and review of the
  entire change from the original base.
- `inspect` means compare the checkout with the returned commit. Inspect
  staged, unstaged and untracked changes. If a clean descendant is known
  task work, run `node scripts/task.mjs recheck ID`. It checks ancestry and
  scope before testing. If unrelated work appeared, keep it intact and run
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
