// Internal checkpoints used by the main Codex conversation. No model calls.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { project } from "../team/project.mjs";
import { git, clean, checkDiff, validateScope, runTests, verify } from "./verify.mjs";

const root = git(process.cwd(), "rev-parse", "--show-toplevel");
const gitDir = git(root, "rev-parse", "--absolute-git-dir");
const text = v => typeof v === "string" && v.trim();
const list = v => Array.isArray(v) && v.every(text);
const input = () => readFileSync(0, "utf8").replace(/\r?\n$/, "");
const json = () => JSON.parse(input());

function requireThat(ok, reason) {
  if (!ok) throw new Error(reason);
}

function start() {
  const request = input();
  requireThat(text(request), "Empty request");
  const base = git(root, "rev-parse", "HEAD");
  clean(root, base);
  const task = mkdtempSync(join(gitDir, "task-"));
  const id = basename(task);
  const work = join(root, ".harness", id);
  writeFileSync(join(task, "request.txt"), request);
  mkdirSync(join(root, ".harness"), { recursive: true });
  git(root, "worktree", "add", "--detach", work, base);
  const baseline = runTests(work);
  requireThat(baseline.passed, "Baseline failed in " + work + "\n" + baseline.log);
  clean(work, base);
  const state = { base, head: base, phase: "plan-investigation", rounds: [], attempts: 0 };
  writeFileSync(join(task, "state.json"), JSON.stringify(state));
  return { id, work, request, phase: state.phase };
}

function advance(action, id) {
  requireThat(/^task-[a-zA-Z0-9]{6}$/.test(id), "Invalid task ID");
  const task = join(gitDir, id);
  const work = join(root, ".harness", id);
  const request = readFileSync(join(task, "request.txt"), "utf8");
  const state = JSON.parse(readFileSync(join(task, "state.json"), "utf8"));
  const { base, head, phase, rounds, contract } = state;
  const save = (name, value) => writeFileSync(join(task, name + ".json"), JSON.stringify(value, null, 2));
  const next = (phase, payload = {}) => {
    state.phase = phase;
    save("state", state);
    return { id, phase, ...payload };
  };
  const briefBuilder = () => next("build", { work, ...state.contract, rounds, feedback: state.feedback });
  requireThat(phase !== "verified", "Already verified");
  clean(root, base);
  requireThat(!git(work, "branch", "--show-current") && git(work, "rev-parse", "HEAD") === head,
    "Unexpected checkout or commit");
  if (phase !== "build") clean(work, head);
  if (contract) requireThat(request === contract.request, "Request changed");

  // The Lead records questions before asking Readers. No edit list yet.
  if (action === "questions" && ["plan-investigation", "plan-implementation"].includes(phase)) {
    const questions = json();
    requireThat(rounds.length < project.maxRounds, "Investigation limit reached");
    requireThat(list(questions) && questions.length && questions.length <= project.maxReaders &&
      new Set(questions.map(q => q.trim())).size === questions.length, "Expected distinct investigation questions");
    state.questions = questions;
    save("investigation-" + (rounds.length + 1), { questions });
    return next("investigate", { work, request, questions });
  }

  if (action === "findings" && phase === "investigate") {
    const answers = json();
    const { questions } = state;
    requireThat(Array.isArray(answers) && answers.length === questions.length &&
      answers.every(a => text(a.question) && text(a.answer) && list(a.evidence) &&
        a.evidence.length && list(a.gaps)), "Expected Reader findings with evidence for each question");
    const byQuestion = new Map(answers.map(a => [a.question, a]));
    requireThat(questions.every(q => byQuestion.has(q)), "Reader findings do not match the investigation plan");
    rounds.push(questions.map(q => byQuestion.get(q)));
    delete state.questions;
    return next("plan-implementation", { work, request, rounds });
  }

  if (action === "assign" && phase === "plan-implementation") {
    const { steps, files, checks, reason } = json();
    requireThat(list(steps) && steps.length, "Expected an ordered implementation plan");
    requireThat(list(files) && list(checks) && checks.length && text(reason), "Incomplete assignment");
    validateScope(files);
    if (head !== base) checkDiff(work, base, files);
    state.contract = { request, steps, files, checks, reason };
    save("assignment-" + rounds.length, state.contract);
    return briefBuilder();
  }

  if (["candidate", "rescope"].includes(action) && phase === "build") {
    const reason = action === "rescope" ? input() : null;
    if (action === "rescope") requireThat(text(reason), "Missing scope request");
    requireThat(++state.attempts <= project.maxBuilds, "Build limit reached");
    git(work, "add", "-A");
    const staged = git(work, "diff", "--cached", "--name-only", "-z");
    if (staged) {
      checkDiff(work, base, contract.files);
      // Do not put the Lead's rationale in the history presented for review.
      git(work, "commit", "-qm", id + ": revision " + state.attempts);
      state.head = git(work, "rev-parse", "HEAD");
      checkDiff(work, base, contract.files);
    }
    if (action === "rescope") {
      requireThat(state.attempts < project.maxBuilds, "Build limit reached");
      state.feedback = [reason];
      return next("plan-investigation", { work, request, reason });
    }
    requireThat(staged, "Empty patch");
    const tests = runTests(work);
    clean(work, state.head);
    if (!tests.passed) {
      requireThat(state.attempts < project.maxBuilds, "Build limit reached\n" + tests.log);
      state.feedback = [tests.log];
      return briefBuilder();
    }
    // Review the result independently. Only expose the request, constraints and evidence.
    return next("review", { work, request, files: contract.files, checks: contract.checks,
      base, commit: state.head, tests: tests.log });
  }

  if (action === "review" && phase === "review") {
    const review = json();
    requireThat(review.commit === head && list(review.findings), "Missing or stale review");
    save("review-" + state.attempts, { base, contract, review });
    if (review.verdict === "changes_requested" && review.findings.length) {
      requireThat(state.attempts < project.maxBuilds, "Build limit reached");
      state.feedback = review.findings;
      return briefBuilder();
    }
    requireThat(review.verdict === "approve" && !review.findings.length, "Invalid verdict");
    save("review", { base, contract, review });
    const result = verify(work, task);
    git(root, "branch", id, result.head);
    git(root, "worktree", "remove", work);
    return next("verified", { branch: id, ...result });
  }
  throw new Error(`Cannot run ${action} in phase ${phase}`);
}

try {
  const [, , action, id] = process.argv;
  const result = action === "start" ? start() : advance(action, id);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error("Task stopped:", error.message);
  process.exitCode = 1;
}
