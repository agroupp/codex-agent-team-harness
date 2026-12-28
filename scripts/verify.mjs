import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trimEnd();
}

function run() {
  const mode = process.argv[2];
  const input = JSON.parse(readFileSync(0, "utf8"));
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

  checkTree();
  if (mode === "record") {
    const { files } = input;
    const valid = f => typeof f === "string" && f.trim();
    if (!Array.isArray(files) || !files.length || !files.every(valid))
      throw new Error("Missing editable files.");
    writeFileSync(file, JSON.stringify({ base: head, files }), { flag: "wx" });
    console.log("Scope recorded at", head);
    return;
  }

  if (mode !== "check") throw new Error("Expected record or check.");
  const { base, files } = JSON.parse(readFileSync(file, "utf8"));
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

  execFileSync(process.execPath, ["--test"], { stdio: "inherit" });
  checkTree();
  console.log("VERIFIED", head);
}

try {
  run();
} catch (error) {
  console.error("Verification failed:", error.message);
  process.exitCode = 1;
}
