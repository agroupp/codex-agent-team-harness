// Exercise the real Verifier and Git in temporary worktrees. Reviews are simulated.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";

function task(t, { source = "yes", tests = "", retries = 2 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "seats-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = join(dir, "root");
  const work = join(dir, "task");
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const save = (path, value) => writeFileSync(join(work, path), value);
  for (const path of ["src", "test"]) mkdirSync(join(root, path), { recursive: true });
  for (const file of ["scripts", "team", "package.json"])
    cpSync(file, join(root, file), { recursive: true });
  const policy = join(root, "team/project.mjs");
  writeFileSync(policy, readFileSync(policy, "utf8").replace("Retries: 2", "Retries: " + retries));
  writeFileSync(join(root, "src/value.js"), "export default " + JSON.stringify(source));
  writeFileSync(join(root, "test/value.test.js"),
    'import test from "node:test"; import value from "../src/value.js";\n' +
    (tests || 'test("expected value", () => { if (value !== "yes") throw Error("wrong value") });'));
  git(root, "init", "-q", "-b", "main");
  git(root, "config", "user.name", "Harness Test");
  git(root, "config", "user.email", "test@example.invalid");
  git(root, "add", ".");
  git(root, "commit", "-qm", "initial");
  git(root, "worktree", "add", "-q", "-b", "task/example", work, "HEAD");
  const head = () => git(work, "rev-parse", "HEAD");
  function run(mode, input = "", ok = true) {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ["scripts/verify.mjs", mode], {
      cwd: work, env, encoding: "utf8", input: typeof input === "string" ? input : JSON.stringify(input)
    });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, ok ? 0 : 1, output);
    if (mode === "check") {
      if (ok) assert.match(result.stdout.trim(), new RegExp("VERIFIED " + head() + "$"));
      else assert.doesNotMatch(result.stdout, /^VERIFIED /m);
    }
    return output;
  }
  const record = () => run("record");
  function commit(file = "src/value.js", value = 'export default "yes";') {
    save(file, value);
    git(work, "add", "--", file);
    git(work, "commit", "-qm", "local change");
    return { commit: head(), verdict: "approve", findings: [], followUps: [] };
  }
  return { dir, root, work, git, run, record, commit, save, head };
}

test("a satisfied request needs only evidence, no patch or approval", t => {
  const { git, work, head, run } = task(t);
  const base = head();
  assert.match(run("test"), /# pass 1/);
  assert.equal(head(), base);
  assert.equal(git(work, "status", "--porcelain"), "");
});

test("a red baseline can be recorded, fixed and verified", t => {
  const { run, record, commit } = task(t, { source: "no" });
  assert.match(run("test", "", false), /wrong value/);
  record();
  run("check", commit());
});

test("new modules and follow-ups are allowed, original checkout can change", t => {
  const { root, run, record, commit } = task(t);
  record();
  const review = commit("src/csv.js", "export const csv = true;");
  writeFileSync(join(root, "notes.txt"), "my draft");
  run("check", { ...review, followUps: ["Pre-existing loader bug"] });
  assert.equal(readFileSync(join(root, "notes.txt"), "utf8"), "my draft");
});

test("an unchanged patch cannot be passed off as implemented", t => {
  const { run, record, head } = task(t);
  record();
  assert.match(run("check", {commit:head(),verdict:"approve",findings:[],followUps:[]}, false), /Empty patch/);
});

test("a runner that discovers zero tests cannot verify a patch", t => {
  const { work, git, run, record, commit } = task(t);
  record();
  git(work, "mv", "test/value.test.js", "src/value.spec.js");
  const review = commit();
  assert.match(run("test", "", false), /# tests 0/);
  assert.match(run("check", review, false), /No passing tests detected/);
});

test("skipped tests alone are insufficient", t => {
  const { run } = task(t, { tests: 'test.skip("later", () => {})' });
  assert.match(run("test", "", false), /No passing tests detected/);
});

test("an environment failure can clear without modifying the approved commit", t => {
  const { dir, run, record, commit, head } = task(t, {
    tests: 'import {existsSync} from "node:fs"; test("service",()=>{ if(existsSync("../offline")) throw Error("offline"); });'
  });
  record();
  const review = commit();
  run("test");
  writeFileSync(join(dir, "offline"), "maintenance");
  assert.match(run("check", review, false), /Retries left: 2/);
  rmSync(join(dir, "offline"));
  run("check", review);
  assert.equal(head(), review.commit);
});

test("the base is recorded once and survives revisions", t => {
  const { run, record, commit } = task(t);
  record();
  const first = commit();
  assert.match(run("record", "", false), /EEXIST/);
  const second = commit("test/fixture.json", "{}");
  assert.match(run("check", first, false), /stale/);
  run("check", second);
});

test("a previous out-of-policy file still blocks a second commit", t => {
  const { run, record, commit } = task(t);
  record();
  commit("outside.txt", "out of scope");
  assert.match(run("check", commit(), false), /Outside project policy: outside.txt/);
});

test("a rename cannot hide a deletion outside policy", t => {
  const { work, git, run, record, commit } = task(t);
  record();
  git(work, "mv", "team/recovery.md", "src/recovery.md");
  assert.match(run("check", commit(), false), /Outside project policy: team\/recovery.md/);
});

test("working tree checks catch staged, unstaged and untracked files", t => {
  const { work, git, run, record, commit, save } = task(t);
  record();
  const review = commit();
  save("notes.txt", "mine");
  assert.match(run("check", review, false), /not clean/);
  git(work, "add", "notes.txt");
  assert.match(run("check", review, false), /not clean/);
  git(work, "restore", "--staged", "notes.txt");
  rmSync(join(work, "notes.txt"));
  save("src/value.js", "modified");
  assert.match(run("check", review, false), /not clean/);
});

test("files created by the tests block verification and are preserved", t => {
  const { work, run, record, commit } = task(t, {
    tests: 'import {writeFileSync} from "node:fs"; test("output",()=>writeFileSync("unexpected","keep"));'
  });
  record();
  assert.match(run("check", commit(), false), /not clean/);
  assert.equal(readFileSync(join(work, "unexpected"), "utf8"), "keep");
});

test("findings, a rejection or malformed follow-ups prevent approval", t => {
  const { run, record, commit } = task(t);
  record();
  const review = commit();
  assert.match(run("check", {...review,findings:["lost bridge reason"]}, false), /unresolved/);
  assert.match(run("check", {...review,verdict:"changes_requested"}, false), /Missing approval/);
  assert.match(run("check", {...review,followUps:null}, false), /follow-ups/);
});

test("the retry limit survives changed causes and commits", t => {
  const { run, record, commit } = task(t);
  record();
  const old = commit();
  assert.match(run("check", "{", false), /Retries left: 2/);
  const broken = commit("src/value.js", 'export default "broken";');
  assert.match(run("check", old, false), /Retries left: 1/);
  assert.match(run("check", broken, false), /Retries left: 0/);
  const fixed = commit();
  run("test");
  assert.match(run("check", fixed, false), /retry limit reached/);
});

test("a zero retry budget stops after the first failure", t => {
  const { run, record, commit } = task(t, { retries: 0 });
  record();
  const review = commit();
  assert.match(run("check", "{}", false), /Retries left: 0/);
  assert.match(run("check", review, false), /retry limit reached/);
});

test("a detached worktree or unrelated history cannot be verified", t => {
  const { run, record, git, work, commit } = task(t);
  record();
  git(work, "switch", "-q", "--detach");
  assert.match(run("record", "", false), /local task branch/);
  git(work, "switch", "-q", "task/example");
  const review = commit();
  const orphan = git(work, "commit-tree", "HEAD^{tree}", "-m", "independent");
  git(work, "reset", "-q", "--soft", orphan);
  assert.match(run("check", {...review, commit:orphan}, false), /merge-base/);
});
