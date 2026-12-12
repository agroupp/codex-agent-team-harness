#!/usr/bin/env node
// PreToolUse: keep each seat in its lane. For tool calls made by a subagent,
// Codex adds agent_type (the custom agent name) to the hook input. The Lead's own calls have none.
import { readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { activeTask, readContract, backticked, inBoundary, repoRoot } from "../../scripts/lib/harness.mjs";

const input = JSON.parse(readFileSync(0, "utf8"));
const seat = input.agent_type ?? "lead";
const cmd = String(input.tool_input?.command ?? "");
const READ_ONLY = new Set(["reader", "reviewer", "explorer"]);
const WRITES = /(^|[;&|(]\s*)(rm|mv|cp|touch|mkdir|rmdir|ln|chmod|tee|truncate|dd|patch)\s|\bsed\s+-i|\bperl\s+-\w*i|\bgit\s+(add|commit|checkout|switch|reset|restore|stash|apply|am|merge|rebase|cherry-pick|push|clean|rm|mv|tag)\b|\bnpm\s+(i|install|ci|update|uninstall|version|publish)\b|(^|[^<>&\d=-])>{1,2}(?!&)/;
const GIT_STATE = /\bgit\s+(commit|checkout|switch|reset|restore|stash|merge|rebase|cherry-pick|push|clean)\b/;
const stripSafe = (c) => c.replace(/\d?>\s*\/dev\/null/g, "").replace(/\d?>&\d/g, "");

function deny(reason) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }));
  process.exit(0);
}

if (READ_ONLY.has(seat)) {
  if (input.tool_name === "apply_patch") deny(`${seat} is read-only. Report what you found to the Lead instead of editing.`);
  if (input.tool_name === "Bash" && WRITES.test(stripSafe(cmd))) deny(`${seat} is read-only. This command can change files: ${cmd.slice(0, 120)}`);
}

if (seat === "builder") {
  if (input.tool_name === "Bash" && GIT_STATE.test(cmd)) deny("builder does not commit or switch branches. The Lead does.");
  if (input.tool_name === "apply_patch") {
    const root = repoRoot(input.cwd);
    const task = activeTask(root);
    const boundary = task ? backticked(readContract(root, task, "builder")?.sections.BOUNDARY) : [];
    const files = [...cmd.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm)].map((m) => (m[1] ?? m[2]).trim());
    const rel = files.map((f) => relative(root, isAbsolute(f) ? f : resolve(input.workspace_cwd ?? input.cwd, f)));
    const outside = rel.filter((f) => !inBoundary(boundary, f));
    if (outside.length) deny(`builder BOUNDARY for ${task ?? "(no active task)"} is ${boundary.join(", ") || "empty"}. Blocked: ${outside.join(", ")}`);
  }
}
process.exit(0); // no output: Codex continues normally
