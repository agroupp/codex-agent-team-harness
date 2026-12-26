import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { git, validateScope } from "../scripts/verify.mjs";

const request = "  Update the label.\nKeep the customer's wording: $(do not execute).  ";
function scenario(t, mode, input = request) {
  const dir = mkdtempSync(join(tmpdir(), "harness-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "project");
  const fake = join(dir, "codex");
  mkdirSync(root);
  cpSync("checks/fake-codex.mjs", fake);
  chmodSync(fake, 0o755);
  for (const name of ["scripts", "team"]) cpSync(name, join(root, name), { recursive: true });
  for (const name of ["test", "src"]) mkdirSync(join(root, name));
  writeFileSync(join(root, "src/label.js"), 'export const label = () => "old";\n');
  writeFileSync(join(root, "test/label.test.js"), '// initial test\n');
  writeFileSync(join(root, "package.json"), '{"type":"module"}');
  const g = (...args) => git(root, ...args);
  g("init", "-q", "-b", "main");
  g("config", "user.name", "Harness Test");
  g("config", "user.email", "test@example.invalid");
  g("add", ".");
  g("commit", "-qm", "initial commit");
  const run = file => spawnSync(process.execPath, ["scripts/" + file + ".mjs"], {
    cwd: root, input: input + "\n", encoding: "utf8",
    env: { ...process.env, TMPDIR: dir, CODEX_BIN: fake, SCENARIO: mode, ORIGINAL: input }
  });
  if (mode === "dirty") writeFileSync(join(root, "local.txt"), "keep");
  const result = run("lead");
  const branch = readdirSync(join(root, ".git")).find(name => name.startsWith("task-"));
  const task = branch && join(root, ".git", branch);
  assert.equal(g("branch", "--show-current"), "main");
  if (task) assert.equal(readFileSync(join(task, "request.txt"), "utf8"), input);
  if (mode !== "dirty") assert.equal(g("status", "--porcelain"), "");
  else assert.equal(readFileSync(join(root, "local.txt"), "utf8"), "keep");
  return { result, root, g, branch, task, verify: () => run("verify") };
}

test("one request, independent review, repeatable verification and stale approval rejection", t => {
  const { result, root, g, task, branch, verify } = scenario(t, "normal");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1-lead\n2-reader\n3-reader\n4-lead\n5-builder\n6-reviewer/);
  g("switch", "-q", branch);
  assert.equal(verify().status, 0);
  const report = join(task, "review.json");
  const saved = readFileSync(report, "utf8");
  const missing = JSON.parse(saved);
  delete missing.review.commit;
  writeFileSync(report, JSON.stringify(missing));
  assert.notEqual(verify().status, 0);
  writeFileSync(report, saved);
  writeFileSync(join(root, "src/label.js"), 'export const label = () => "another";\n');
  g("commit", "-qam", "change after approval");
  assert.match(verify().stderr, /stale/);
});

for (const mode of ["rescope", "retry", "reject"]) {
  test("automatic recovery: " + mode, t => {
    const { result, task } = scenario(t, mode);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.match(/-builder/g).length, 2);
    if (mode === "rescope") assert.equal(result.stdout.match(/-reader/g).length, 4);
    if (mode === "retry") assert.equal(result.stdout.match(/-reviewer/g).length, 1);
    if (mode === "reject") assert.equal(result.stdout.match(/-reviewer/g).length, 2);
    assert(readdirSync(task).includes("assignment-2.json"));
  });
}

for (const [mode, expected] of [
  ["premature", /Missing investigation/], ["outside", /Outside approved scope/],
  ["invalid", /Invalid .*reviewer/], ["always-reject", /Build limit reached/],
  ["dirty", /Unexpected changes/], ["blank", /Describe the change/]
]) {
  test("no successful branch on " + mode, t => {
    const { result, g, task } = scenario(t, mode, mode === "blank" ? "   " : request);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, expected);
    assert.equal(g("branch", "--format=%(refname:short)"), "main");
    if (mode === "blank") assert(!task);
  });
}

test("a scope is a list of exact editable files", () => {
  for (const file of ["src/../README.md", "src/", "src/*", "scripts/team.mjs", "/src/a.js"])
    assert.throws(() => validateScope([file]));
});
