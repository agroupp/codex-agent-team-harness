// Feed deterministic handoffs through the same checkpoints the Lead uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { git, validateScope } from "../scripts/verify.mjs";

const request = "  Use uppercase labels.\nKeep the customer's spelling.  ";
const answers = [{ question: "Who prints labels?", answer: "label()", evidence: ["src/label.js:1"], gaps: [] }];
const questions = answers.map(a => a.question);
const plan = { steps: ["Uppercase the label before display"], files: ["src/label.js"],
  checks: ["Print HELLO"], reason: "The display layer owns label formatting" };

function scenario(t) {
  const root = mkdtempSync(join(tmpdir(), "seats-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const f of ["scripts", "team", ".gitignore", "package.json"])
    cpSync(f, join(root, f), { recursive: true });
  for (const f of ["src", "test"]) mkdirSync(join(root, f));
  writeFileSync(join(root, "src/label.js"), 'export const label = "hello";\n');
  writeFileSync(join(root, "test/label.test.js"), 'import { label } from "../src/label.js";\nif (!label) throw Error("empty label");\n');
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
    assert.deepEqual(assignment.rounds, [answers]);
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
    ["base", "checks", "commit", "files", "id", "phase", "request", "tests", "work"]);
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
  for (const invalid of [[], ["   "], [...questions, ...questions], { files: plan.files }, ["a", "b", "c", "d"]])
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
test("scope change requires new evidence", t => {
  const { prepare, run, edit, approve, record } = scenario(t);
  prepare();
  edit("HELLO");
  assert.equal(run("rescope", "Need the test file").phase, "plan-investigation");
  assert.throws(() => run("assign", plan), /Cannot run/);
  assert.throws(() => run("findings", answers), /Cannot run/);
  const question = "Which test exercises the formatter?";
  run("questions", [question]);
  run("findings", [{ question, answer: "Label test", evidence: ["test/label.test.js:1"], gaps: [] }]);
  const steps = [...plan.steps, "Check the result in the label test"];
  const revised = run("assign", { ...plan, steps, files: [...plan.files, "test/label.test.js"] });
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
  assert.throws(() => approve(commit), /stale/);
  assert.equal(approve(again.commit).phase, "verified");
});
test("reject out-of-scope changes", t => {
  const { prepare, run, edit } = scenario(t);
  prepare();
  edit("other", "src/other.js");
  assert.throws(() => run("candidate"), /Outside approved scope/);
});
test("reject missing commit or invalid verdict", t => {
  const { prepare, run, edit, approve } = scenario(t);
  prepare();
  edit("HELLO");
  const { commit } = run("candidate");
  assert.throws(() => approve(undefined), /Missing/);
  assert.throws(() => run("review", { commit, verdict: "maybe", findings: [] }), /Invalid verdict/);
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
test("allow exact paths only", () => {
  for (const file of ["src/../README.md", "src/", "src/*", "scripts/team.mjs", "/src/a.js"])
    assert.throws(() => validateScope([file]));
});
