import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { project } from "../team/project.mjs";

const maxRetries = project.maxVerificationRetries;
if (!Number.isSafeInteger(maxRetries) || maxRetries < 0)
  throw new Error("Expected a nonnegative retry limit.");

function withRetryLimit(log, check) {
  const failures = existsSync(log) ? readFileSync(log, "utf8").trimEnd().split("\n").length : 0;
  if (failures > maxRetries) throw new Error("Verification retry limit reached.");
  try {
    check();
  } catch (error) {
    appendFileSync(log, JSON.stringify(error.message) + "\n");
    console.error("Retries left:", maxRetries - failures);
    throw error;
  }
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trimEnd();
}

function run() {
  const mode = process.argv[2];
  if (mode === "test") return runTests();
  const readInput = () => JSON.parse(readFileSync(0, "utf8"));
  const branch = git("branch", "--show-current");
  if (!branch) throw new Error("Use a local task branch.");
  const dir = git("rev-parse", "--absolute-git-dir");
  const file = join(dir, "base-" + encodeURIComponent(branch));
  const head = git("rev-parse", "HEAD");

  function checkTree() {
    if (git("status", "--porcelain", "--untracked-files=all"))
      throw new Error("The working tree is not clean.");
    if (git("rev-parse", "HEAD") !== head || git("branch", "--show-current") !== branch)
      throw new Error("The checkout changed during verification.");
  }

  if (mode === "record") {
    checkTree();
    writeFileSync(file, head, { flag: "wx" });
    console.log("Base recorded at", head);
    return;
  }

  if (mode !== "check") throw new Error("Expected test, record or check.");
  const base = readFileSync(file, "utf8");
  withRetryLimit(file + ".failures", () => {
    checkTree();
    checkPatch(readInput(), base, head);
    checkTree();
    console.log("VERIFIED", head);
  });
}

function checkPatch(input, base, head) {
  const { verdict, findings, followUps } = input;
  if (verdict !== "approve" || !Array.isArray(findings) || findings.length)
    throw new Error("Missing approval or unresolved findings.");
  if (!Array.isArray(followUps) || followUps.some(f => typeof f !== "string"))
    throw new Error("Expected a list of follow-ups.");
  if (input.commit !== head)
    throw new Error("Review is stale. HEAD differs from the approved commit.");

  git("merge-base", "--is-ancestor", base, head);
  const paths = git("diff", "--no-renames", "--name-only", "-z", base, head, "--")
    .split("\0").filter(Boolean);
  if (!paths.length) throw new Error("Empty patch.");
  for (const file of paths) {
    if (!project.editable.some(path => file === path || file.startsWith(path + "/")))
      throw new Error("Outside project policy: " + file);
  }
  runTests();
}

function runTests() {
  const [command, ...args] = project.test;
  const result = spawnSync(command, args, {
    encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024
  });
  const output = (result.stdout ?? "") + "\n" + (result.stderr ?? "");
  process.stdout.write(output);
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Project tests failed.");
  if (!project.ranTests(output)) throw new Error("No passing tests detected.");
}

try {
  run();
} catch (error) {
  console.error("Verification failed:", error.message);
  process.exitCode = 1;
}
