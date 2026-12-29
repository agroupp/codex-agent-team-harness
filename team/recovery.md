# When a check fails

The Lead owns recovery. Preserve user work. Inspect the failure and diff.
Retry only after addressing the cause. Stop if you cannot make progress.
Explain what remains unverified. Ask only for a needed decision or permission.

## Decide what to do next

Use `maxVerificationRetries` in `team/project.mjs` for automatic recovery.
Count retries across fixes, reviews and revisions. Respect the Verifier's
remaining retries too. Never restart to reset the limit. Replanning alone
costs no retry. A baseline failure is evidence, not a failed repair.

- For a defect, give the Builder the failure and expected behavior.
- For a missing, invalid or stale verdict, obtain a fresh independent review.
- If a service recovers, confirm it and retry the same clean commit with
  the same approval only if requirements and code are unchanged.
- If a dependency, permission or unrelated failure still blocks the checks,
  preserve the work and explain the blocker. Never weaken a required check.
- Preserve unexpected edits. Never stage, reset or discard someone else's work.

Retest each revision and get fresh review against the original base.
When the budget runs out, stop and report what failed and what you tried.
