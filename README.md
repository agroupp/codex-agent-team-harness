# A five-seat harness for coding agents

## Try it in Codex

Open a local checkout of this project in Codex. Start a new conversation at the repository root and send this message.

> Close dirt trails when at least 25 mm of rain falls in 24 hours, even if they're steep. Show how much rain fell and over what period. If the park has already closed a trail, keep its reason. Leave other surfaces alone.

That is the only request. The conversation you opened is the **Lead**. It investigates, delegates implementation and review, runs the checks and reports the result. There is no second app or task form. Your normal Codex permission settings still apply.

Start from committed code. The Lead creates a local Git worktree on its own branch. If you need uncommitted edits in the task, tell the Lead.

Use a local Codex client with [project instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [native subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) and permission to run project checks and local Git operations. You need Git with a commit identity and Node.js 22 or later for this example. It uses no external npm packages. Review the repository before granting trust. Running a task uses model calls and executes project tests, including newly written tests.

## What should change?

The hiking app already reads rainfall. In the sample storm, Pine Traverse is open, Ridge Loop is steep and River Path is open. The first two are dirt trails. Both should close with the reason `31 mm of rain in 24 hours`. The paved path should stay open. An explicit park closure must keep its reason, even during a storm.

[App alone](https://github.com/agroupp/codex-agent-team-harness/tree/65803bd47a4067647d929bf1c230421c8e6c5856) · [Step 1](https://github.com/agroupp/codex-agent-team-harness/tree/guide/step-1) · [Step 2](https://github.com/agroupp/codex-agent-team-harness/tree/guide/step-2) · [Step 3](https://github.com/agroupp/codex-agent-team-harness/tree/guide/step-3) · [Step 4](https://github.com/agroupp/codex-agent-team-harness/tree/guide/step-4) · [Step 5](https://github.com/agroupp/codex-agent-team-harness/tree/guide/step-5) · [Reference solution](https://github.com/agroupp/codex-agent-team-harness/commit/b0ab068e213c80849d82a726df6d99fbe84c4a78)

The reference patch predates this workflow. A fresh run may produce a different solution.

## Where to change the harness

[AGENTS.md](AGENTS.md) tells Codex when to act as the Lead and which instructions to read. It stays the same throughout the guide.

| To change | Edit |
| --- | --- |
| Planning, delegation and review | [team/workflow.md](team/workflow.md) |
| How the Lead responds to failed checks | [team/recovery.md](team/recovery.md) |
| Test command, editable directories and limits | [team/project.mjs](team/project.mjs) |
| A single role | [Reader](.codex/agents/reader.toml), [Builder](.codex/agents/builder.toml) or [Reviewer](.codex/agents/reviewer.toml) |
| The checks themselves | [scripts/verify.mjs](scripts/verify.mjs) |

Step 5 and main use the same instructions, role definitions and Verifier. Only the Reviewer needs to return machine-readable JSON. The Lead handles the other handoffs directly in the conversation.

## What the Lead decides

The Lead keeps your original request and any later clarifications. If you change the threshold to 30 mm, it updates the checks, tells the Builder and obtains fresh approval. The Verifier cannot see the chat.

**Does the app already do this?** The Lead demonstrates the behavior and finishes without creating a patch if the request is already satisfied. It reports any checks that it could not run.

**What do we need to learn?** The Lead can look up a simple answer itself. For this change, [Readers](.codex/agents/reader.toml) can trace how the surface and rainfall reach [the status function](src/cli.js#L15-L18) and which warning takes priority. Independent questions can run in parallel.

**What should change?** One [Builder](.codex/agents/builder.toml) gets the request, evidence, short plan and observable checks. Here is one possible plan.

1. Test 24.9 mm, exactly 25 mm and preservation of the bridge warning.
2. Apply the rain rule after park closures and before steepness.
3. Check the storm report and try different rainfall amounts on different trails.

## Who looks for existing code?

The Builder decides which files to create or edit within project policy. Before adding logic it checks existing helpers, callers and tests. If a decision is still unclear, the Lead can give one Reader a focused question. Replan only when the answer changes the plan.

For example, a CSV export can add a formatter and tests while using [`assess`](src/report.js) for trail status. Copying that decision into the formatter would leave two rules to maintain. The Reviewer checks the full diff for such duplication, cites both locations and explains the risk. Similar-looking code with independent purposes can stay separate.

## How the change is checked

The Lead measures the baseline in the task worktree. An existing failure may be exactly what you asked it to fix. The Lead can investigate and repair it. Unrelated failures stay separate and still prevent a verified result if the required suite fails.

The Lead inspects the diff and new files, stages only task changes and commits locally after testing. A fresh [Reviewer](.codex/agents/reviewer.toml) gets the current request, expected outcomes, working directory, starting and proposed commits and test output. The Lead keeps its plan and Builder conversation out of the review.

The [Verifier](scripts/verify.mjs) records the starting commit once. After approval it checks the verdict, commit, ancestry, changed paths and clean worktree, runs the project tests and checks the worktree again. The [project settings](team/project.mjs) restrict edits to the app, tests and fixtures. The hiking app requires a successful command and at least one passing test in the TAP summary. The Reviewer still needs to check which behaviors the tests exercise.

## What if verification fails?

Stay in the same conversation. The [recovery rules](team/recovery.md) send defects to the Builder and stale approvals to a fresh Reviewer. If a temporary dependency recovers, the Lead can retry the same approved commit when the requirements and checkout are unchanged. Replanning alone uses no retry. The default is two retries after the first failure. The Lead tracks recovery in the chat and the Verifier enforces its own ceiling on failed final checks in the task worktree. A change of commit does not reset the count.

After success the Lead reports the branch, commit, tests and follow-ups. It leaves blocked work available for inspection. It never merges or pushes. The instructions rely on a trusted project and a Lead that passes the actual verdict unchanged. They do not isolate agent permissions or prove authorship of a verdict.

## Use this in another project

Merge the instructions into the existing AGENTS.md and copy the three role definitions, team files and scripts/verify.mjs. Preserve existing rules. Set the project command, test evidence and editable paths once. Paths are relative to the project root and can name a file or directory. Ensure the checks run in a fresh worktree with its required dependencies. Compare the baseline with your usual suite and try an empty test selection. Keep Node.js 22 or newer and Git available even if the project uses another language.

## Maintainer checks

Run `npm test` for the app and `npm run test:harness` for the Verifier. The latter runs real Git commands and tests in temporary worktrees with simulated review replies. It does not exercise a live Codex session.
