# A five-seat harness for coding agents

## Try it in Codex

Open a clean local checkout of this project in Codex. Start a new conversation at the repository root and send this message.

> Close dirt trails when at least 25 mm of rain falls in 24 hours, even if they're steep. Show how much rain fell and over what period. If the park has already closed a trail, keep its reason. Leave other surfaces alone.

That is the only request. The conversation you opened is the **Lead**. It delegates the investigation, implementation and review inside Codex, runs the checks and reports the result. There is no second app or task form. Your normal Codex permission settings still apply.

Use a local Codex client with [project instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [native subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) and permission to run project checks and local Git operations. You need Git with a commit identity and Node.js 22 or later for this example. It uses no external npm packages. Review the repository before granting trust. Running a task uses model calls and executes project tests, including newly written tests.

## What should change?

The hiking app already reads rainfall. In the sample storm, Pine Traverse is open, Ridge Loop is steep and River Path is open. The first two are dirt trails. Both should close with the reason `31 mm of rain in 24 hours`. The paved path should stay open. An explicit park closure must keep its reason, even during a storm.

[App alone](https://github.com/agroupp/codex-agent-team-harness/tree/65803bd47a4067647d929bf1c230421c8e6c5856) · [First Lead instructions](https://github.com/agroupp/codex-agent-team-harness/tree/adb25b66244cebdf00577387a3433652cfcd1564) · [Reference solution](https://github.com/agroupp/codex-agent-team-harness/commit/b0ab068e213c80849d82a726df6d99fbe84c4a78)

The reference patch predates this workflow. A fresh run may produce a different solution.

## How it works

1. The main conversation follows [AGENTS.md](AGENTS.md) and [the workflow](team/workflow.md). It records the request and gives Readers questions about the code.
2. [Readers](.codex/agents/reader.toml) investigate independently. The Lead uses their evidence to choose the editable files and acceptance checks.
3. One [Builder](.codex/agents/builder.toml) implements the change and tests in a separate local worktree. A scope change requires another investigation. Failed checks go back to the Builder.
4. A fresh [Reviewer](.codex/agents/reviewer.toml) compares the commit to the original request. A rejected patch needs another build and review.
5. The [Verifier](scripts/verify.mjs) checks the commit ID, scope, working tree and tests. The Lead reports the resulting local branch and commit. The original checkout stays in place. Nothing gets merged or published.

The [task helper](scripts/task.mjs) records each stage and performs local Git operations. It never prompts a person or launches a model. The [project settings](team/project.mjs) define the test command, eligible paths and retry limits. The checkout under `.harness/` is removed on success and retained on failure. The local task record under the Git directory contains the request and handoffs. Keep secrets out of requests.

Role instructions guide agent behavior. Agents inherit parent permissions. The Git checks detect changes to tracked and unignored files after the fact. They cannot prove who wrote a verdict or guarantee that the Lead copied every word correctly.

## Maintainer checks

The app suite is `npm test`. The workflow suite is `npm run test:harness`. It supplies simulated agent replies to real local Git repositories and exercises the happy path, retries, scope checks and stale approvals. It does not exercise a live Codex session.
