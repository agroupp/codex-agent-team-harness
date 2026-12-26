// Feed deterministic handoffs through the same checkpoints the Lead uses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { git, validateScope } from "../scripts/verify.mjs";

const request = "  Use uppercase labels.\nKeep the customer's spelling.  ";
const answers = [{ question: "Who prints labels?", answer: "label()", evidence: ["src/label.js:1"], gaps: [] }];
const plan = { files: ["src/label.js"], checks: ["Print HELLO"], reason: "Change label()" };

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
    run("findings", answers);
    assert.equal(run("assign", plan).request, request);
  }
  function edit(value, path = "src/label.js") {
    writeFileSync(join(work, path), "export const label = " + JSON.stringify(value) + ";\n");
  }
  function approve(commit) {
    return run("review", { commit, verdict: "approve", findings: [] });
  }
  return { root, g, run, prepare, edit, approve };
}

test("original request survives discovery, review and verification", t => {
  const { g, root, prepare, edit, run, approve } = scenario(t);
  prepare();
  edit("HELLO");
  const review = run("candidate");
  assert.equal(review.request, request);
  assert(!review.rounds && !review.feedback && !review.reason);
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
  assert.throws(() => run("findings", []), /evidence/);
});
test("scope change requires new evidence", t => {
  const { prepare, run, edit, approve } = scenario(t);
  prepare();
  edit("HELLO");
  run("rescope", "Need the test file");
  assert.throws(() => run("assign", plan), /Cannot run/);
  run("findings", answers);
  run("assign", { ...plan, files: [...plan.files, "test/label.test.js"] });
  edit("test", "test/label.test.js");
  assert.equal(approve(run("candidate").commit).phase, "verified");
});
test("test failure goes back to the Builder", t => {
  const { prepare, run, edit } = scenario(t);
  prepare();
  edit("");
  const failed = run("candidate");
  assert.equal(failed.phase, "build");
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
