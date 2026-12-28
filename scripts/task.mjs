// Internal checkpoints used by the main Codex conversation. No model calls.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { project } from "../team/project.mjs";
import { git, clean, checkDiff, validateScope, runTests, verify, CheckoutChanged, TestsFailed } from "./verify.mjs";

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
  const state = { base, head: base, phase: "plan-investigation", rounds: [], attempts: 0, failures: [] };
  writeFileSync(join(task, "state.json"), JSON.stringify(state));
  return { id, work, request, phase: state.phase };
}

function advance(action, id) {
  requireThat(/^task-[a-zA-Z0-9]{6}$/.test(id), "Invalid task ID");
  const task = join(gitDir, id);
  const request = readFileSync(join(task, "request.txt"), "utf8");
  const state = JSON.parse(readFileSync(join(task, "state.json"), "utf8"));
  let work = join(root, ".harness", state.checkout ?? id);
  const { base, head, phase, rounds, contract } = state;
  state.failures ??= [];
  const save = (name, value) => writeFileSync(join(task, name + ".json"), JSON.stringify(value, null, 2));
  const next = (phase, payload = {}) => {
    state.phase = phase;
    save("state", state);
    return { id, phase, ...payload };
  };
  const briefBuilder = () => next("build", { work, ...state.contract, rounds, feedback: state.feedback });
  // Keep the recovery history and implementation plan out of the review.
  const briefReviewer = () => next("review", { work, request, files: contract.files,
    checks: contract.checks, base, commit: state.head, tests: state.tests });
  function block(reason) {
    state.blocker = reason;
    next("blocked");
    throw new Error(reason + "\nWork preserved in " + work);
  }
  function checkDetached() {
    if (git(work, "branch", "--show-current"))
      throw new CheckoutChanged("Unexpected branch in the task checkout");
    clean(work, state.head);
  }
  function recover(route, reason) {
    state.failures.push({ commit: state.head, route, reason });
    if (state.failures.length > project.maxVerificationRetries)
      block("Verification retry limit reached.\n" + state.failures.map(f => f.route + ": " + f.reason).join("\n"));
    if (route === "review") return briefReviewer();
    if (route === "inspect") return next("inspect", { work, commit: state.head, reason });
    if (state.attempts >= project.maxBuilds) block("Build limit reached.\n" + reason);
    state.feedback = [reason];
    return briefBuilder();
  }
  function checkCandidate() {
    const tests = runTests(work);
    try {
      checkDetached();
    } catch (error) {
      if (error instanceof CheckoutChanged) return recover("inspect", error.message);
      throw error;
    }
    if (!tests.passed) {
      if (state.attempts >= project.maxBuilds) block("Build limit reached.\n" + tests.log);
      state.feedback = [tests.log];
      return briefBuilder();
    }
    state.tests = tests.log;
    return briefReviewer();
  }
  requireThat(phase !== "verified", "Already verified");
  requireThat(phase !== "blocked", state.blocker);
  clean(root, base);
  if (contract) requireThat(request === contract.request, "Request changed");
  // Keep unexpected work intact. Only the Lead can decide what belongs to this task.
  if (phase === "inspect" && action === "isolate") {
    const name = id + "-retry-" + state.failures.length;
    work = join(root, ".harness", name);
    git(root, "worktree", "add", "--detach", work, head);
    state.checkout = name;
    save("state", state);
    return checkCandidate();
  }
  if (phase === "inspect" && action === "recheck") {
    const current = git(work, "rev-parse", "HEAD");
    requireThat(!git(work, "branch", "--show-current"), "Expected a detached task checkout");
    clean(work, current);
    git(work, "merge-base", "--is-ancestor", head, current);
    checkDiff(work, base, contract.files);
    state.head = current;
    return checkCandidate();
  }
  try {
    if (git(work, "branch", "--show-current") || git(work, "rev-parse", "HEAD") !== head)
      throw new CheckoutChanged("Unexpected checkout or commit");
    if (phase !== "build") clean(work, head);
  } catch (error) {
    if (phase === "review" && action === "review" && error instanceof CheckoutChanged)
      return recover("inspect", error.message);
    throw error;
  }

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
    // Return accidental edits for correction before staging anything.
    const tracked = git(work, "diff", "--name-only", "--no-renames", "-z", "HEAD", "--");
    const added = git(work, "ls-files", "--others", "--exclude-standard", "-z");
    const outside = (tracked + added).split("\0").filter(f => f && !contract.files.includes(f));
    if (outside.length)
      return recover("build", "Outside approved scope: " + outside.join(", ") +
        ". Preserve user edits. Correct only your own changes or report a missing dependency.");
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
      if (state.attempts >= project.maxBuilds) block("Build limit reached");
      state.feedback = [reason];
      return next("plan-investigation", { work, request, reason });
    }
    requireThat(staged, "Empty patch");
    return checkCandidate();
  }

  if (action === "review" && phase === "review") {
    let review;
    try {
      review = json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return recover("review", "Missing or malformed review");
    }
    if (review?.commit !== head || !list(review.findings) ||
        (review.followUps !== undefined && !list(review.followUps)))
      return recover("review", "Missing, malformed or stale review");
    const approval = { base, contract, review };
    if (review.verdict === "changes_requested" && review.findings.length) {
      save("review-" + state.attempts, approval);
      if (state.attempts >= project.maxBuilds) block("Build limit reached");
      state.feedback = review.findings;
      return briefBuilder();
    }
    if (review.verdict !== "approve" || review.findings.length)
      return recover("review", "Invalid verdict or unresolved findings");
    let result;
    try {
      result = verify(work, task, approval);
      checkDetached();
    } catch (error) {
      if (error instanceof TestsFailed) return recover("build", error.message);
      if (error instanceof CheckoutChanged) return recover("inspect", error.message);
      throw error;
    }
    save("review-" + state.attempts, approval);
    save("review", approval);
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
