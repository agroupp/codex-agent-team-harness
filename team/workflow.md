# Instructions for the Lead

You run every step from the original project root. Use native Codex
subagents for all model work. The helper handles local Git operations,
records and tests. It never calls a model or prompts for input.

For steps with input, send data on standard input. Use a quoted here-document
with a delimiter absent from the data, or an equivalent literal input facility.
Never evaluate the request or a model reply as a command. Replace ID below
with the task ID returned by start. Pass the absolute work path to each agent.

1. **Capture.** Run `node scripts/task.mjs start` with the user's original
   message as plain text. Check the stored wording. The helper checks the
   baseline and returns the task ID and an isolated worktree.
2. **Investigate.** Form one to three focused questions about behavior,
   dependencies and tests. Delegate them to separate `reader` subagents
   in parallel, sharing the original request. Supply no edit list. Wait for all.
   Send the JSON array of their replies to `node scripts/task.mjs findings ID`.
   Repeat for unresolved dependencies. Respect the limits in `team/project.mjs`.
3. **Assign.** Derive exact editable paths and observable acceptance checks
   from the evidence. Send a JSON object with `files` and `checks` (arrays of
   strings) and `reason` (a string) to `node scripts/task.mjs assign ID`.
   Preserve explicit user constraints. Never turn an unresolved product choice
   into a requirement. Report a blocker when a necessary decision is missing.
4. **Implement.** Delegate the returned assignment to one `builder` subagent.
   Wait for it. For a scope request, send the explanation as plain text to
   `node scripts/task.mjs rescope ID`. Return to investigation, then issue a
   new assignment. Otherwise run `node scripts/task.mjs candidate ID`.
   If it returns `build`, send the failure and assignment back to the Builder.
5. **Review.** When the helper returns `review`, spawn a fresh `reviewer`
   with no inherited conversation. Pass the returned JSON only. Send its
   actual JSON verdict to `node scripts/task.mjs review ID`. On `build`, return
   to step 4 with the feedback. Every revision needs a new review.
6. **Finish.** The review command automatically runs the Verifier on approval.
   Only `verified` means success. Tell the user what changed, test results,
   commit and local branch. Never merge, deploy or push.

Stop on a nonzero exit. Keep the checkout for inspection. If you cannot
provide a fresh review context, report that limitation. Do not manufacture
evidence or ask the user to perform routine handoffs.
