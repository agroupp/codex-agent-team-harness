#!/usr/bin/env node
// T3: run a reader or the reviewer as its own read-only Codex session.
// The sandbox, not the prompt, keeps it read-only, and it sees only what this script gives it.
//   node scripts/seat.mjs reader <TASK-ID> <area>   -> .git/codex-harness/<TASK-ID>-reader-<area>.md
//   node scripts/seat.mjs reviewer <TASK-ID>        -> team/reviews/<TASK-ID>.json
// Options: --dry-run prints the codex command. CODEX_BIN picks the codex binary.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { capture, git, harnessDir, readContract, repoRoot } from "./lib/harness.mjs";

const [seat, task, area] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const dryRun = process.argv.includes("--dry-run");
if (!["reader", "reviewer"].includes(seat) || !/^T-\d{4}$/.test(task ?? "") || (seat === "reader" && !area)) {
  console.error("usage: seat.mjs reader <TASK-ID> <area> | seat.mjs reviewer <TASK-ID> [--dry-run]");
  process.exit(2);
}
const root = repoRoot();
const toml = readFileSync(join(root, ".codex", "agents", `${seat}.toml`), "utf8");
const instructions = toml.match(/developer_instructions\s*=\s*"""\n?([\s\S]*?)"""/)[1].trim();
const contractName = seat === "reader" ? `reader-${area}` : "builder";
const contract = readContract(root, task, contractName);
if (!contract) { console.error(`missing team/contracts/${task}/${contractName}.md`); process.exit(2); }

let prompt = `${instructions}\n\n# Contract (${contract.path.slice(root.length + 1)})\n\n${contract.text}`;
const args = ["exec", "--sandbox", "read-only", "--ephemeral", "--cd", root];
let out;
if (seat === "reviewer") {
  const head = git(["rev-parse", "HEAD"], root);
  const base = process.env.HARNESS_BASE ?? "main";
  const diff = git(["diff", `${base}...HEAD`], root);
  const test = capture("npm", ["test", "--silent"], root);
  prompt += `\n# Diff (git diff ${base}...HEAD)\n\n\`\`\`diff\n${diff}\n\`\`\`\n\n# Tests (npm test, exit ${test.status})\n\n\`\`\`\n${(test.stdout + test.stderr).slice(-4000)}\n\`\`\`\n\nHEAD is ${head}.\n`;
  out = join(root, "team", "reviews", `${task}.json`);
  args.push("--output-schema", join(root, ".codex", "review.schema.json"));
} else {
  mkdirSync(harnessDir(root), { recursive: true });
  out = join(harnessDir(root), `${task}-reader-${area}.md`);
}
args.push("--output-last-message", out, "-");

const codex = process.env.CODEX_BIN ?? "codex";
console.error(`[seat] ${codex} ${args.join(" ")}  (prompt: ${prompt.length} chars on stdin)`);
if (dryRun) process.exit(0);
const r = spawnSync(codex, args, { cwd: root, input: prompt, stdio: ["pipe", "inherit", "inherit"] });
if (r.status !== 0) process.exit(r.status ?? 1);
if (seat === "reviewer") {
  const review = JSON.parse(readFileSync(out, "utf8"));
  console.error(`[seat] review ${review.verdict} for ${review.task} at ${review.reviewed_commit.slice(0, 7)}`);
}
console.error(`[seat] wrote ${out.slice(root.length + 1)}`);
