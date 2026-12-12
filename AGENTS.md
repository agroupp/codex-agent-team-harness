# Team rules for Codex in this repo

The main Codex session is the **Lead**. It plans, writes contracts, hands out work, commits and records state. It does not write feature code above T0.

## Seats

| Seat | Runs as | May write |
| --- | --- | --- |
| Lead | your main Codex session | `team/PLAN.md`, `team/DECISIONS.md`, `team/PROGRESS.md`, `team/contracts/`, `team/reviews/`, git commits |
| reader | custom agent `reader` (T2) or `node scripts/seat.mjs reader ...` (T3) | nothing |
| builder | custom agent `builder`, exactly one per task | only the BOUNDARY paths in its contract |
| reviewer | custom agent `reviewer` with no forked history (T2) or `node scripts/seat.mjs reviewer ...` (T3) | nothing |
| verifier | `node scripts/verify.mjs` | nothing. Its exit code decides "done" |

## Tiers

Pick the smallest tier that fits and write it in `team/PLAN.md`.

- **T0** one-line fix, docs, or config. Lead edits directly, then runs the Verifier. Outside `src/`, `test/` and `team/` the sandbox asks you to approve the write.
- **T1** small change in code you already understand. Lead writes the builder contract, spawns one `builder`, runs the Verifier.
- **T2** a feature that touches code you have not mapped. Spawn up to three `reader` agents in parallel first, then one `builder`, then one `reviewer` with no forked history, then the Verifier.
- **T3** risky or wide change. Same as T2, but readers and the reviewer run as separate read-only Codex sessions through `scripts/seat.mjs`, so the sandbox, not the prompt, keeps them read-only.

## Lead procedure

1. Create `task/<TASK-ID>` from `main`. Write the plan entry in `team/PLAN.md` (task, tier, seats).
2. For every handoff, write `team/contracts/<TASK-ID>/<seat>.md` with five headings: `## TASK`, `## OUTPUT`, `## TOOLS`, `## BOUNDARY`, `## DONE WHEN`. Put the task id in `team/contracts/ACTIVE`.
3. Readers: spawn them in parallel, one area each, and wait for all of them. Paste each summary under "Findings" in `team/PROGRESS.md`.
4. Builder: spawn exactly one `builder` with its contract path. Never run two builders at once. The builder does not commit. You review `git status` and commit its work.
5. Reviewer: start it without forked history (`fork_context` false, or `fork_turns = "none"`). Give it only the contract path. Save its JSON verdict to `team/reviews/<TASK-ID>.json` and commit.
6. Record each choice and its reason in `team/DECISIONS.md` and the state in `team/PROGRESS.md`. Commit.
7. Run `node scripts/verify.mjs`. Only when it exits 0, end your reply with `TASK COMPLETE: <TASK-ID>`. A Stop hook reruns the Verifier when you write that line and sends you back if it fails.

## Never

- Never let a reader or reviewer edit files. Hooks block it and the Verifier fails the task if the tree changed during their run.
- Never widen a builder's BOUNDARY after it starts. Write a new contract instead.
- Never say a task is done without a passing Verifier run.
