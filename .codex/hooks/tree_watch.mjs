#!/usr/bin/env node
// SubagentStart / SubagentStop for read-only seats. Fingerprint the working tree when a reader
// or reviewer starts, compare when it stops, and log any change for the Verifier.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { git, harnessDir, repoRoot } from "../../scripts/lib/harness.mjs";

const mode = process.argv[2];
const input = JSON.parse(readFileSync(0, "utf8"));
const root = repoRoot(input.cwd);
const dir = harnessDir(root);
mkdirSync(dir, { recursive: true });
const snapFile = join(dir, `snap-${input.agent_id}.json`);

function snapshot() {
  const head = git(["rev-parse", "HEAD"], root);
  const status = git(["status", "--porcelain=v1", "--untracked-files=all"], root);
  const diff = git(["diff", "HEAD", "--binary"], root);
  return { head, files: status.split("\n").filter(Boolean), hash: createHash("sha256").update(`${head}\n${status}\n${diff}`).digest("hex") };
}

if (mode === "start") {
  writeFileSync(snapFile, JSON.stringify(snapshot()));
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SubagentStart",
    additionalContext: `You are the ${input.agent_type} seat and you are read-only. The working tree was fingerprinted. Any change you make is logged and fails the task.` } }));
  process.exit(0);
}

const before = existsSync(snapFile) ? JSON.parse(readFileSync(snapFile, "utf8")) : null;
const after = snapshot();
rmSync(snapFile, { force: true });
if (!before || before.hash === after.hash) { console.log("{}"); process.exit(0); }

const touched = after.files.filter((f) => !before.files.includes(f));
if (before.head !== after.head) touched.push("HEAD moved");
const what = touched.join(", ") || "content of files that were already modified";
appendFileSync(join(dir, "violations.log"), `${new Date().toISOString()} ${input.agent_type} ${input.agent_id} changed the tree: ${what}\n`);
console.log(JSON.stringify(input.stop_hook_active
  ? { systemMessage: `${input.agent_type} changed the working tree (${what}). Logged for the Verifier.` }
  : { decision: "block", reason: `You are read-only and the working tree changed during your run (${what}). Make no further changes. Tell the Lead exactly which files you touched and why.` }));
