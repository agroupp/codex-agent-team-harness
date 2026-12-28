import { execFileSync } from "node:child_process";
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
  const readInput = () => JSON.parse(readFileSync(0, "utf8"));
  const branch = git("branch", "--show-current");
  if (!branch) throw new Error("Use a local task branch.");
  const dir = git("rev-parse", "--absolute-git-dir");
  const file = join(dir, "scope-" + encodeURIComponent(branch) + ".json");
  const head = git("rev-parse", "HEAD");

  function checkTree() {
    if (git("status", "--porcelain", "--untracked-files=all"))
      throw new Error("The working tree is not clean.");
    if (git("rev-parse", "HEAD") !== head || git("branch", "--show-current") !== branch)
      throw new Error("The checkout changed during verification.");
  }

  if (mode === "record" || mode === "rescope") {
    checkTree();
    const { files } = readInput();
    const valid = f => typeof f === "string" && f.trim();
    if (!Array.isArray(files) || !files.length || !files.every(valid))
      throw new Error("Missing editable files.");
    const first = mode === "record";
    const base = first ? head : JSON.parse(readFileSync(file, "utf8")).base;
    writeFileSync(file, JSON.stringify({ base, files }), { flag: first ? "wx" : "w" });
    console.log("Scope recorded at", base);
    return;
  }

  if (mode !== "check") throw new Error("Expected record, rescope or check.");
  const { base, files } = JSON.parse(readFileSync(file, "utf8"));
  withRetryLimit(file + ".failures", () => {
    checkTree();
    checkPatch(readInput(), base, files, head);
    checkTree();
    console.log("VERIFIED", head);
  });
}

function checkPatch(input, base, files, head) {
  const { verdict, findings, followUps } = input;
  if (verdict !== "approve" || !Array.isArray(findings) || findings.length)
    throw new Error("Missing approval or unresolved findings.");
  if (!Array.isArray(followUps) || followUps.some(f => typeof f !== "string"))
    throw new Error("Expected a list of follow-ups.");
  if (input.commit !== head)
    throw new Error("Review is stale. HEAD differs from the approved commit.");

  git("merge-base", "--is-ancestor", base, head);
  const changed = git("diff", "--no-renames", "--name-only", "-z", base, head, "--")
    .split("\0").filter(Boolean);
  if (!changed.length) throw new Error("Empty patch.");
  for (const path of changed) {
    if (!files.includes(path)) throw new Error("Outside scope: " + path);
  }

  const [command, ...args] = project.test;
  execFileSync(command, args, { stdio: "inherit" });
}

try {
  run();
} catch (error) {
  console.error("Verification failed:", error.message);
  process.exitCode = 1;
}
