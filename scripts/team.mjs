import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { project } from "../team/project.mjs";
import { codex } from "./codex.mjs";
import { git, clean, checkDiff, validateScope, runTests, verify } from "./verify.mjs";

export async function runTeam(task) {
  const root = git(process.cwd(), "rev-parse", "--show-toplevel");
  const base = git(root, "rev-parse", "HEAD");
  clean(root, base);
  const request = readFileSync(join(task, "request.txt"), "utf8");
  const branch = basename(task);
  const work = mkdtempSync(join(tmpdir(), "five-seat-"));
  git(root, "worktree", "add", "--detach", work, base);
  const run = codex(work, task);
  const save = (name, data) => writeFileSync(join(task, name + ".json"), JSON.stringify(data, null, 2));
  save("run", { base, work });
  console.log("Isolated worktree:", work);

  let head = base;
  const findings = [];
  let rounds = 0;

  async function investigate(reason, previous) {
    // Every new scope needs fresh evidence. A Builder cannot expand its own scope.
    const start = rounds;
    while (true) {
      const plan = await run("lead", {
        request, findings, reason, previous, editable: project.editable,
        phase: rounds === start ? "ask Readers first" : "decide from evidence"
      });
      clean(work, head);
      if (plan.action === "blocked") throw new Error(plan.reason);
      if (plan.action === "build") {
        if (rounds === start || !plan.checks.length) throw new Error("Missing investigation or checks");
        validateScope(plan.files);
        if (previous?.files.some(path => !plan.files.includes(path)))
          throw new Error("Revised scope dropped previously assigned files");
        return { request, files: plan.files, checks: plan.checks, reason: plan.reason };
      }
      const questions = plan.questions;
      if (plan.files.length || !questions.length || questions.length > project.maxReaders)
        throw new Error("Discovery needs focused questions and no edit list");
      if (++rounds > project.maxRounds) throw new Error("Investigation limit reached");
      const results = await Promise.all(questions.map(async question => ({
        question, ...await run("reader", { request, question })
      })));
      clean(work, head);
      if (results.some(result => !result.evidence.length)) throw new Error("Missing Reader evidence");
      findings.push(...results);
      save("findings", findings);
    }
  }

  try {
    const baseline = runTests(work);
    if (!baseline.passed) throw new Error("Baseline failed\n" + baseline.log);
    clean(work, head);
    let contract = await investigate("New task");
    let feedback = [];
    for (let attempt = 1; attempt <= project.maxBuilds; attempt++) {
      save(`assignment-${attempt}`, { contract, feedback });
      const builder = await run("builder", { contract, findings, feedback });
      if (git(work, "rev-parse", "HEAD") !== head || git(work, "branch", "--show-current"))
        throw new Error("Builder changed Git history or branch");
      git(work, "add", "-A");
      const staged = git(work, "diff", "--cached", "--name-only", "-z");
      if (!staged && builder.status === "ready") throw new Error("Builder supplied no changes");
      let changed;
      if (staged) {
        changed = checkDiff(work, base, contract.files);
        git(work, "commit", "-qm", `${branch}: ${builder.summary.split("\n")[0].slice(0, 100)}`);
        head = git(work, "rev-parse", "HEAD");
      }
      if (builder.status === "rescope") {
        if (attempt === project.maxBuilds) throw new Error(builder.summary);
        contract = await investigate(builder.summary, contract);
        continue;
      }
      const tests = runTests(work);
      clean(work, head);
      if (!tests.passed) {
        feedback = [tests.log];
        continue;
      }
      // Only the request, criteria, Git coordinates and independent test evidence cross over.
      const response = await run("reviewer", {
        request, files: contract.files, checks: contract.checks,
        base, commit: head, changed, tests: tests.log
      });
      clean(work, head);
      const review = { ...response, commit: head };
      save(`review-${attempt}`, { base, contract, review });
      if (review.verdict !== "approve" || review.findings.length) {
        feedback = review.findings;
        if (!feedback.length) throw new Error("Review requested changes without findings");
        continue;
      }
      save("review", { base, contract, review });
      const verified = verify(work, task);
      git(root, "branch", branch, verified.head);
      git(root, "worktree", "remove", work);
      console.log("Tests passed. Reviewer approved", verified.head);
      console.log("Files:", verified.changed.join(", "));
      console.log("Local branch:", branch);
      return;
    }
    throw new Error("Build limit reached\n" + feedback.join("\n"));
  } catch (error) {
    save("failure", { work, message: error.message });
    throw error;
  }
}
