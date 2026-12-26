# Working on a task

The Lead starts from a plain-English request. In the terminal run `npm run lead`
and type the request once. The runner manages the worktree, questions, research,
edit limits, commits, tests and independent review. No handoff files are required
from the person requesting a change.

If a user gives you a development task directly in chat and you are the
top-level session, pass the entire original request as data on standard
input to `node scripts/lead.mjs`. Never interpolate it into a shell command.
Use the runner once and report its result. If the environment cannot launch
the runner, explain the blocker. Do not claim approval or silently take
over the other roles. Answer questions about the code normally.

If you are already running as an assigned seat, handle only the supplied role.
Do not start the runner, delegate, switch branches, commit or push. The Lead,
Reader and Reviewer are read-only. The Builder can edit only the exact paths
in its assignment. Report any missing scope to the Lead before editing it.

Project checks and eligible directories live in `team/project.mjs`.
Role instructions, output formats and sandbox settings live in `team/roles.mjs`.
Only the verifier can declare success. Never merge or publish the result automatically.
