# A five-seat harness for coding agents

## Try it in Codex

Open a clean local checkout of this project in Codex. Start a new conversation at the repository root and send this message.

> Close dirt trails when at least 25 mm of rain falls in 24 hours, even if they're steep. Show how much rain fell and over what period. If the park has already closed a trail, keep its reason. Leave other surfaces alone.

That is the only request. The conversation you opened is the **Lead**. It delegates the investigation, implementation and review inside Codex, runs the checks and reports the result. There is no second app or task form. Your normal Codex permission settings still apply.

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

The guide builds a small standalone Verifier. On this branch [scripts/task.mjs](scripts/task.mjs) also manages task records, isolated Git checkouts and handoffs. The Lead runs it automatically.

## What the Lead plans

The Lead follows [AGENTS.md](AGENTS.md) and [the workflow](team/workflow.md). It saves the original request and makes two decisions. Here is one possible run.

**Investigation plan.** The Lead records questions before delegating them to [Readers](.codex/agents/reader.toml). How do we identify a dirt trail? Where does the rainfall come from? Which rule decides what the hiker sees? Each reply must include evidence. Both inputs already reach [the function that decides the status](src/cli.js#L15-L18).

**Implementation plan.** The Lead can now give one [Builder](.codex/agents/builder.toml) a short sequence of steps.

1. Add regression tests for the 25 mm threshold and the bridge warning.
2. Check rainfall after park closures and before steepness.
3. Exercise the storm report and check that the paved trail stays open.

The Builder gets the original request, plan, Reader findings and acceptance checks. A simple fix may need only one action. If a dependency invalidates the plan, the Lead investigates the gap and revises the assignment. Each investigation and assignment stays in the local task record.

## Who looks for existing code?

The Builder decides which files to create or edit within project policy. Before adding logic it checks existing helpers, callers and tests. If a decision is still unclear, the Lead can give one Reader a focused question. Replan only when the answer changes the plan.

For example, a CSV export can add a formatter and tests while using [`assess`](src/report.js) for trail status. Copying that decision into the formatter would leave two rules to maintain. The Reviewer checks the full diff for such duplication, cites both locations and explains the risk. Similar-looking code with independent purposes can stay separate.

## How the change is checked

The Builder works in an isolated checkout. Failed checks go back to the Builder. A fresh [Reviewer](.codex/agents/reviewer.toml) receives the request, expected outcomes, paths changed according to Git, revisions and test results. The Lead keeps its plan out of this handoff so the Reviewer can challenge the approach. A rejected patch needs another build and review.

The [Verifier](scripts/verify.mjs) checks the commit ID, project directory restrictions, working tree and tests. Deciding whether each change belongs to the task requires review. The Lead reports the resulting local branch and commit. The original checkout stays in place. Nothing gets merged or published.

## What if verification fails?

Stay in the same conversation. The Lead [handles recovery](team/recovery.md). A failed final test goes back to the Builder with the output. A stale approval goes to a fresh Reviewer. The Lead checks unexpected edits before proceeding. It can leave unrelated work intact and test the known commit in another checkout. When edits conflict, it asks only for the decision it needs.

The [project setting](team/project.mjs) `maxVerificationRetries` controls how many retries follow the first failure. A new commit, a different failure or a revised plan does not reset the count. Once the retries are exhausted the task stops without a verified branch. The Lead explains what it tried and what remains unverified. Independent build and investigation limits can stop work earlier.

The [task helper](scripts/task.mjs) records each stage and performs local Git operations. It never prompts a person or launches a model. The [project settings](team/project.mjs) define the test command, eligible paths and retry limits. A successful task removes its active checkout under `.harness/`. Blocked tasks and checkouts set aside to protect local edits stay in place. The local task record under the Git directory contains the request and handoffs. Keep secrets out of requests.

Role instructions guide agent behavior. Agents inherit parent permissions. The Git checks detect changes to tracked and unignored files after the fact. They cannot prove who wrote a verdict or guarantee that the Lead copied every word correctly.

## Maintainer checks

The app suite is `npm test`. The workflow suite is `npm run test:harness`. It supplies simulated agent replies to real local Git repositories and exercises the happy path, retries, scope checks and stale approvals. It does not exercise a live Codex session.
