import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { project } from "../team/project.mjs";

export function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trimEnd();
}

export class CheckoutChanged extends Error {}
export class TestsFailed extends Error {}

export function clean(work, commit) {
  if (git(work, "rev-parse", "HEAD") !== commit ||
      git(work, "status", "--porcelain", "--untracked-files=all")) {
    throw new CheckoutChanged("Unexpected changes to the working tree or commit");
  }
}

export function validateScope(files) {
  if (!files.length || files.some(path =>
    !project.editable.some(root => path.startsWith(root)) ||
    path !== posix.normalize(path) || /[\\*?[\]\0\r\n]/.test(path) ||
    path.endsWith("/") || path.split("/").includes(".git"))) {
    throw new Error("Expected exact paths within editable project directories");
  }
}

export function checkDiff(work, base, files) {
  validateScope(files);
  const changed = git(work, "diff", "--cached", "--no-renames", "--name-only", "-z", base)
    .split("\0").filter(Boolean);
  const outside = changed.filter(path => !files.includes(path));
  if (outside.length) throw new Error("Outside approved scope: " + outside.join(", "));
  if (!changed.length) throw new Error("Empty patch");
  return changed;
}

export function runTests(work) {
  const [command, ...args] = project.test;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(command, args, {
    cwd: work, env, encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) throw result.error;
  return { passed: result.status === 0, log: (result.stdout + result.stderr).slice(-5000) };
}

export function verify(work, task, approval) {
  const request = readFileSync(join(task, "request.txt"), "utf8");
  const { base, contract, review } = approval ?? JSON.parse(readFileSync(join(task, "review.json"), "utf8"));
  const head = git(work, "rev-parse", "HEAD");
  if (!request.trim() || request !== contract.request || !contract.checks.length)
    throw new Error("Missing checks or changed request");
  if (review.verdict !== "approve" || review.findings.length !== 0)
    throw new Error("No independent approval");
  if (head !== review.commit) throw new CheckoutChanged("Review is stale. HEAD differs from the approved commit.");
  clean(work, head);
  git(work, "merge-base", "--is-ancestor", base, head);
  const changed = checkDiff(work, base, contract.files);
  const tests = runTests(work);
  clean(work, head);
  if (!tests.passed) throw new TestsFailed("Tests failed\n" + tests.log);
  return { head, changed, tests: tests.log };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const work = process.cwd();
    const id = git(work, "branch", "--show-current");
    if (!/^task-[a-zA-Z0-9]{6}$/.test(id)) throw new Error("Switch to the local task branch first");
    const task = join(git(work, "rev-parse", "--absolute-git-dir"), id);
    const result = verify(work, task);
    console.log("Verified", result.head, result.changed);
  } catch (error) {
    console.error("Verification failed:", error.message);
    process.exitCode = 1;
  }
}
