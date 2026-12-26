# A five-seat harness for coding agents

Give the Lead one development request. It works out what to investigate, commissions a patch and gets an independent review. A script checks the result. The example uses Codex and a small JavaScript app called **trailcheck**. The five responsibilities carry over to other projects.

## Try the example

Use a clean local clone, Git with a commit identity, Node.js 22 or later and an authenticated [Codex CLI](https://developers.openai.com/codex/noninteractive/). The demo uses no external npm packages. Use a trusted checkout on Linux, macOS or WSL. The project test command runs on your machine, including tests written during the run. Use an isolated development environment for unfamiliar code.

Run `npm run lead`. At **What should change?** type a single line, for example

> Close dirt trails when at least 25 mm of rain falls in 24 hours, even if they're steep. Show how much rain fell and over what period. If the park has already closed a trail, keep its reason. Leave other surfaces alone.

That is the whole task. You can also pipe a multiline request to `node scripts/lead.mjs`. Each model call uses your Codex account. A normal first attempt uses five to seven calls, depending on the number of Readers. The runner prints the active role as it works.

The starting app already reads the rainfall. To see what the park publishes before the change, run

```bash
node bin/trailcheck.js --feed fixtures/conditions-storm.json fixtures/*.gpx
```

Pine Traverse is open. Ridge Loop is steep. River Path is open. The expected change closes the first two with a reason giving 31 mm in 24 hours. The paved trail stays open. Separately check a park closure during a storm and the difference between 24.9 and 25 mm.

[Start with just the app](https://github.com/agroupp/codex-agent-team-harness/tree/65803bd47a4067647d929bf1c230421c8e6c5856) · [Capture a request only](https://github.com/agroupp/codex-agent-team-harness/tree/3f6e5f0627bbff9a10ff9a77321c238163bb5bd6) · [Original reference patch](https://github.com/agroupp/codex-agent-team-harness/commit/b0ab068e213c80849d82a726df6d99fbe84c4a78)

The reference patch shows one solution from the earlier example. It is separate from the automated runner. A new run may produce a different implementation.

## What happens automatically

1. The **Lead** keeps the original wording in a unique local task directory. The runner creates a separate Git worktree at the starting commit and checks the baseline. The Lead asks one to three questions about behavior and dependencies.
2. **Readers** search in parallel and return file and symbol references, test coverage and gaps. The Lead can ask follow-up questions. Only after receiving evidence can it assign exact editable paths and acceptance checks.
3. One **Builder** implements the feature and tests. It may inspect other files. If it needs a broader scope it requests another investigation. The runner checks staged changes against the assignment before committing locally. Failures go back to the Builder.
4. A fresh **Reviewer** sees the original request, criteria, scope, Git revisions and test results. It examines the diff independently. Requested changes trigger another build, tests and review.
5. The **Verifier** requires approval of the exact commit, checks the complete change against the allowed paths, reruns project tests and checks the tree again. On success the runner prints a local `task-` branch name. Your original checkout stays where it was. Nothing is pushed, merged or deployed.

Switch to the printed branch in the same checkout to inspect the result and run `npm run verify` again. A later commit invalidates the approval. The local record lives under the Git directory and stays out of the patch. It is an audit aid, not a signed attestation. It includes the original text, findings, assignments, replies and verdict. Keep sensitive information out of requests.

A missing decision, invalid response, failed baseline, scope violation or exhausted retry budget stops the task. Inspect the reported task directory and worktree on failure. The runner preserves unfinished work there. For an unwanted clean worktree use `git worktree remove` with its printed path after inspecting it.

## Adapt it

- [Project settings](team/project.mjs) hold the test command as an argument array, editable roots and limits. The example allows three discovery rounds and three build attempts. Use the test runner for your stack. Projects with dependencies also need a way to prepare them in each fresh worktree.
- [Role definitions](team/roles.mjs) hold the instructions, response formats and sandbox choices. The exact files change with the task. The directory policy stays with the project.
- [The Codex adapter](scripts/codex.mjs) uses a fresh `codex exec` for each call. Set `CODEX_BIN` to an executable path if needed. To use a different model runner, replace the adapter and preserve the response shapes and role permissions.
- [The runner](scripts/team.mjs) coordinates the seats. [The Verifier](scripts/verify.mjs) checks Git and tests. Scope checks catch changes after an agent runs. They do not confine a process to individual files.

## Test without model calls

```bash
npm test
npm run test:harness
```

The first command runs the app tests. The second uses [scripted responses](checks/fake-codex.mjs) and real temporary Git repositories. It exercises the command-line adapter, discovery, retries, independent review and failure cases. It does not establish how well a live model handles the request.
