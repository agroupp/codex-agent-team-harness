// Feed deterministic handoffs through the same checkpoints the Lead uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { git, outsideProject } from "../scripts/verify.mjs";

const request = "  Use uppercase labels.\nKeep the customer's spelling.  ";
const answers = [{ question: "Who prints labels?", answer: "label()", evidence: ["src/label.js:1"], gaps: [] }];
const questions = answers.map(a => a.question);
const plan = { steps: ["Uppercase the label before display"],
  checks: ["Print HELLO"], reason: "The display layer owns label formatting" };

function scenario(t, extraTest = "") {
  const root = mkdtempSync(join(tmpdir(), "seats-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const f of ["scripts", "team", ".gitignore", "package.json"])
    cpSync(f, join(root, f), { recursive: true });
  for (const f of ["src", "test"]) mkdirSync(join(root, f));
  writeFileSync(join(root, "src/label.js"), 'export const label = "hello";\n');
  writeFileSync(join(root, "test/label.test.js"), 'import { label } from "../src/label.js";\nif (!label) throw Error("empty label");\n');
  if (extraTest) writeFileSync(join(root, "test/extra.test.js"), extraTest);
  const g = (...args) => git(root, ...args);
  g("init", "-q", "-b", "main");
  g("config", "user.name", "Harness Test");
  g("config", "user.email", "test@example.invalid");
  g("add", ".");
  g("commit", "-qm", "initial");
  let id, work;
  function run(action, data = "") {
    const input = typeof data === "string" ? data : JSON.stringify(data);
    const result = spawnSync(process.execPath, ["scripts/task.mjs", action, id ?? ""],
      { cwd: root, input: input + "\n", encoding: "utf8" });
    if (result.status !== 0) throw new Error(result.stderr);
    const out = JSON.parse(result.stdout);
    if (action === "start") {
      ({ id, work } = out);
      assert.equal(out.request, request);
    }
    return out;
  }
  function prepare() {
    run("start", request);
    run("questions", questions);
    run("findings", answers);
    const assignment = run("assign", plan);
    assert.equal(assignment.request, request);
    assert.deepEqual(assignment.steps, plan.steps);
    assert(!("files" in assignment));
    assert.deepEqual(assignment.rounds, [answers]);
    return assignment;
  }
  function edit(value, path = "src/label.js") {
    writeFileSync(join(work, path), "export const label = " + JSON.stringify(value) + ";\n");
  }
  function approve(commit) {
    return run("review", { commit, verdict: "approve", findings: [] });
  }
  const record = name => JSON.parse(readFileSync(join(root, ".git", id, name + ".json"), "utf8"));
  return { root, g, run, prepare, edit, approve, record };
}

test("original request survives discovery, review and verification", t => {
  const { g, root, prepare, edit, run, approve } = scenario(t);
  prepare();
  edit("HELLO");
  const review = run("candidate");
  assert.equal(review.request, request);
  assert.deepEqual(review.checks, plan.checks);
  assert.deepEqual(Object.keys(review).sort(),
    ["base", "changed", "checks", "commit", "id", "phase", "request", "tests", "work"]);
  assert.deepEqual(review.changed, ["src/label.js"]);
  assert(!JSON.stringify(review).includes(plan.steps[0]));
  assert(!git(review.work, "log", "-1", "--format=%B").includes(plan.reason));
  const out = approve(review.commit);
  assert.equal(out.phase, "verified");
  assert.equal(g("branch", "--show-current"), "main");
  assert.equal(g("status", "--porcelain"), "");
  g("switch", "-q", out.branch);
  const verify = () => spawnSync(process.execPath, ["scripts/verify.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(verify().status, 0);
  writeFileSync(join(root, "src/label.js"), 'export const label = "Changed";\n');
  g("commit", "-qam", "After approval");
  assert.match(verify().stderr, /stale/);
});
test("do not assign before discovery", t => {
  const { run } = scenario(t);
  run("start", request);
  assert.throws(() => run("assign", plan), /Cannot run/);
  assert.throws(() => run("findings", answers), /Cannot run/);
  run("questions", questions);
  assert.throws(() => run("assign", plan), /Cannot run/);
  assert.throws(() => run("findings", []), /evidence/);
});
test("the Lead must plan distinct questions and collect matching evidence in any reply order", t => {
  const { run, record } = scenario(t);
  run("start", request);
  for (const invalid of [[], ["   "], [...questions, ...questions], { steps: plan.steps }, ["a", "b", "c", "d"]])
    assert.throws(() => run("questions", invalid), /distinct investigation questions/);
  const extra = { question: "Where does the text originate?", answer: "The caller", evidence: ["src/label.js:1"], gaps: [] };
  const both = [...questions, extra.question];
  const investigation = run("questions", both);
  assert.equal(investigation.request, request);
  assert(!("files" in investigation));
  assert.deepEqual(record("investigation-1"), { questions: both });
  assert.throws(() => run("findings", answers), /evidence/);
  assert.throws(() => run("findings", [...answers, ...answers]), /do not match/);
  assert.throws(() => run("findings", [...answers, { ...extra, evidence: [] }]), /evidence/);
  assert.deepEqual(run("findings", [extra, ...answers]).rounds, [[...answers, extra]]);
});
test("require an ordered implementation plan and preserve its order", t => {
  const { run, record } = scenario(t);
  run("start", request);
  run("questions", questions);
  run("findings", answers);
  for (const steps of [undefined, [], "just do it", [""]])
    assert.throws(() => run("assign", { ...plan, steps }), /implementation plan/);
  const steps = ["Check mixed case input", "Apply uppercase", "Check the displayed result"];
  assert.deepEqual(run("assign", { ...plan, steps }).steps, steps);
  assert.deepEqual(record("assignment-1").steps, steps);
});
test("a follow-up investigation supersedes a pending implementation decision", t => {
  const { run } = scenario(t);
  run("start", request);
  run("questions", questions);
  run("findings", answers);
  const followUp = "Which consumers use this label?";
  run("questions", [followUp]);
  assert.throws(() => run("assign", plan), /Cannot run/);
  assert.throws(() => run("findings", answers), /do not match/);
  run("findings", [{ ...answers[0], question: followUp }]);
  assert.equal(run("assign", plan).rounds.length, 2);
});
test("a changed assumption requires new evidence", t => {
  const { prepare, run, edit, approve, record } = scenario(t);
  prepare();
  edit("HELLO");
  assert.equal(run("rescope", "Existing tests only check for nonempty output").phase, "plan-investigation");
  assert.throws(() => run("assign", plan), /Cannot run/);
  assert.throws(() => run("findings", answers), /Cannot run/);
  const question = "Which test exercises the formatter?";
  run("questions", [question]);
  run("findings", [{ question, answer: "Label test", evidence: ["test/label.test.js:1"], gaps: [] }]);
  const steps = [...plan.steps, "Check the result in the label test"];
  const revised = run("assign", { ...plan, steps });
  assert.deepEqual(revised.steps, steps);
  assert.deepEqual(record("assignment-1").steps, plan.steps);
  assert.deepEqual(record("assignment-2").steps, steps);
  writeFileSync(join(revised.work, "test/label.test.js"), 'import { label } from "../src/label.js";\nif (label !== "HELLO") throw Error("wrong case");\n');
  assert.equal(approve(run("candidate").commit).phase, "verified");
});
test("test failure goes back to the Builder", t => {
  const { prepare, run, edit } = scenario(t);
  prepare();
  edit("");
  const failed = run("candidate");
  assert.equal(failed.phase, "build");
  assert.deepEqual(failed.steps, plan.steps);
  assert.deepEqual(failed.rounds, [answers]);
  assert.match(failed.feedback[0], /empty label/);
  edit("HELLO");
  assert.equal(run("candidate").phase, "review");
});
test("review rejection requires a new commit and approval", t => {
  const { prepare, run, edit, approve } = scenario(t);
  prepare();
  edit("Hi");
  const { commit } = run("candidate");
  const fix = run("review", { commit, verdict: "changes_requested", findings: ["Wrong casing"] });
  assert.equal(fix.phase, "build");
  assert.deepEqual(fix.steps, plan.steps);
  assert.deepEqual(fix.rounds, [answers]);
  edit("HELLO");
  const again = run("candidate");
  assert.deepEqual(approve(commit), again);
  assert.equal(approve(again.commit).phase, "verified");
});
test("return edits outside project policy before staging", t => {
  const { prepare, run, edit, approve } = scenario(t);
  prepare();
  edit("HELLO");
  edit("other", "scripts/other.js");
  const fix = run("candidate");
  assert.equal(fix.phase, "build");
  assert.match(fix.feedback[0], /Outside project policy: scripts\/other.js/);
  assert(!('files' in fix));
  assert.equal(git(fix.work, "diff", "--cached", "--name-only"), "");
  rmSync(join(fix.work, "scripts/other.js"));
  assert.equal(approve(run("candidate").commit).phase, "verified");
});
test("missing and invalid replies request independent reviews, even on the last retry", t => {
  const { prepare, run, edit, approve, record } = scenario(t);
  prepare();
  edit("HELLO");
  const review = run("candidate");
  assert.deepEqual(approve(undefined), review);
  assert.deepEqual(run("review", { commit: review.commit, verdict: "maybe", findings: [] }), review);
  assert.equal(approve(review.commit).phase, "verified");
  assert.equal(record("state").failures.length, 2);
});
test("bound repeated rejections", t => {
  const { prepare, run, edit } = scenario(t);
  prepare();
  for (let i = 1; i <= 3; i++) {
    edit("label" + i);
    const { commit } = run("candidate");
    const reject = () => run("review", { commit, verdict: "changes_requested", findings: ["Wrong label"] });
    if (i < 3) reject();
    else assert.throws(reject, /Build limit/);
  }
});
test("preserve a dirty checkout", t => {
  const { run, root } = scenario(t);
  writeFileSync(join(root, "local.txt"), "keep");
  assert.throws(() => run("start", request), /Unexpected changes/);
});
test("reject blank requests", t => {
  const { run } = scenario(t);
  assert.throws(() => run("start", "  "), /Empty request/);
});
test("directory policy permits new modules and rejects protected paths", () => {
  assert.deepEqual(outsideProject(["src/route/[id].js", "test/a.js", "bin/cli", "fixtures/data",
    "src-backup/file.js", "scripts/task.mjs", "AGENTS.md"]),
    ["src-backup/file.js", "scripts/task.mjs", "AGENTS.md"]);
});

test("new files need no replan and the Reviewer can reject a copied rule", t => {
  const { prepare, run, record, approve } = scenario(t);
  const { work: taskDir } = prepare();
  const write = (path, source) => writeFileSync(join(taskDir, path), source);
  write("src/label.js", 'export const upper = value => value.toUpperCase();\nexport const label = upper("hello");\n');
  write("src/display.js", 'export const display = value => value.toUpperCase();\n');
  write("test/display.test.js", 'import { display } from "../src/display.js";\nif (display("hello") !== "HELLO") throw Error("wrong case");\n');
  const first = run("candidate");
  assert.deepEqual(first.changed, ["src/display.js", "src/label.js", "test/display.test.js"]);
  assert.equal(first.phase, "review");
  const finding = "src/display.js repeats upper in src/label.js. Use one casing rule so outputs stay consistent.";
  const fix = run("review", {commit: first.commit, verdict: "changes_requested", findings: [finding]});
  assert.equal(fix.phase, "build");
  assert.deepEqual(fix.feedback, [finding]);
  write("src/display.js", 'export { upper as display } from "./label.js";\n');
  const revised = run("candidate");
  assert.notEqual(revised.commit, first.commit);
  assert.equal(revised.base, first.base);
  assert.deepEqual(revised.changed, first.changed);
  assert.equal(record("state").rounds.length, 1);
  assert.equal(record("state").failures.length, 0);
  const done = approve(revised.commit);
  assert.equal(done.phase, "verified");
  assert.deepEqual(done.changed, first.changed);
});

const failFinal = `
  import { existsSync } from "node:fs";
  import { label } from "../src/label.js";
  if (existsSync("../final-check") && label !== "HELLO") throw Error("wrong final label");
`;

test("a failing final test returns to the Builder before a fresh review", t => {
  const { prepare, edit, run, record, approve } = scenario(t, failFinal);
  prepare();
  edit("Hello");
  const first = run("candidate");
  writeFileSync(join(first.work, "..", "final-check"), "ready");
  const fix = approve(first.commit);
  assert.equal(fix.phase, "build");
  assert.match(fix.feedback[0], /wrong final label/);
  assert.equal(fix.request, request);
  assert.throws(() => record("review"), /ENOENT/);
  assert.throws(() => approve(first.commit), /Cannot run/);
  edit("HELLO");
  const second = run("candidate");
  assert.equal(second.phase, "review");
  assert.equal(second.base, first.base);
  assert.notEqual(second.commit, first.commit);
  assert.deepEqual(Object.keys(second), Object.keys(first));
  assert.deepEqual(approve(first.commit), second);
  assert.equal(approve(second.commit).phase, "verified");
  assert.deepEqual(record("state").failures.map(f => f.route), ["build", "review"]);
  assert.equal(record("review").review.commit, second.commit);
});

test("three failures across causes and revisions permanently stop that task", t => {
  const { prepare, edit, run, record, approve, g } = scenario(t, failFinal);
  prepare();
  edit("Hello");
  const first = run("candidate");
  assert.deepEqual(run("review", "bad json"), first);
  writeFileSync(join(first.work, "..", "final-check"), "ready");
  assert.equal(approve(first.commit).phase, "build");
  edit("HELLO");
  const second = run("candidate");
  assert.throws(() => approve(first.commit), /Verification retry limit/);
  assert.throws(() => approve(second.commit), /Verification retry limit/);
  assert.equal(record("state").phase, "blocked");
  assert.deepEqual(record("state").failures.map(f => f.route), ["review", "build", "review"]);
  assert.equal(g("branch", "--list", first.id), "");
  assert.equal(git(second.work, "rev-parse", "HEAD"), second.commit);
  assert.throws(() => record("review"), /ENOENT/);
});

test("preserve uncommitted work and review the known candidate in isolation", t => {
  const { prepare, edit, run, approve, record } = scenario(t);
  prepare();
  edit("HELLO");
  const first = run("candidate");
  edit("user edit");
  const inspect = approve(first.commit);
  assert.equal(inspect.phase, "inspect");
  assert.throws(() => run("recheck"), /Unexpected changes/);
  const again = run("isolate");
  assert.notEqual(again.work, first.work);
  assert.equal(again.commit, first.commit);
  assert.equal(again.phase, "review");
  assert.equal(approve(again.commit).phase, "verified");
  assert.match(readFileSync(join(first.work, "src/label.js"), "utf8"), /user edit/);
  assert.equal(record("state").failures.length, 1);
});

test("a subsequent task commit needs new tests and review against the original base", t => {
  const { prepare, edit, run, approve } = scenario(t);
  prepare();
  edit("HELLO");
  const first = run("candidate");
  edit("HELLO!");
  git(first.work, "commit", "-qam", "Known task revision");
  assert.equal(approve(first.commit).phase, "inspect");
  const fresh = run("recheck");
  assert.equal(fresh.phase, "review");
  assert.notEqual(fresh.commit, first.commit);
  assert.equal(fresh.base, first.base);
  assert.deepEqual(approve(first.commit), fresh);
  assert.equal(approve(fresh.commit).phase, "verified");
});

test("a new commit outside project policy cannot be accepted by rechecking", t => {
  const { prepare, edit, run, approve } = scenario(t);
  prepare();
  edit("HELLO");
  const original = run("candidate");
  edit("separate", "scripts/other.js");
  git(original.work, "add", "scripts/other.js");
  git(original.work, "commit", "-qm", "Unrelated edit");
  assert.equal(approve(original.commit).phase, "inspect");
  assert.throws(() => run("recheck"), /Outside project policy/);
  const fresh = run("isolate");
  assert.equal(fresh.commit, original.commit);
  assert.equal(approve(fresh.commit).phase, "verified");
  assert.match(readFileSync(join(original.work, "scripts/other.js"), "utf8"), /separate/);
});

test("a file written by the final test is preserved before any cleanup", t => {
  const { prepare, edit, run, approve } = scenario(t, `
    import { existsSync, writeFileSync } from "node:fs";
    if (existsSync("../final-check")) writeFileSync("unexpected.txt", "keep this");
  `);
  prepare();
  edit("HELLO");
  const first = run("candidate");
  const signal = join(first.work, "..", "final-check");
  writeFileSync(signal, "ready");
  assert.equal(approve(first.commit).phase, "inspect");
  rmSync(signal);
  const fresh = run("isolate");
  assert.equal(fresh.phase, "review");
  assert.equal(approve(fresh.commit).phase, "verified");
  assert.equal(readFileSync(join(first.work, "unexpected.txt"), "utf8"), "keep this");
});
