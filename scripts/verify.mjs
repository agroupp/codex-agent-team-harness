#!/usr/bin/env node
// Verifier seat: a script, not an opinion. Exit 0 means done. Anything else means not done.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { FIELDS, SHARED, capture, git, repoRoot, harnessDir, activeTask, readContract, backticked, inBoundary } from "./lib/harness.mjs";

const root = repoRoot();
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: Boolean(ok), detail });

// The branch tasks start from. A fresh clone may only have origin/main.
function baseRef(root) {
  for (const ref of [process.env.HARNESS_BASE, "main", "origin/main", "master", "origin/master"].filter(Boolean)) {
    try { git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], root); return ref; } catch {}
  }
  throw new Error("no base branch found (set HARNESS_BASE)");
}

const task = activeTask(root);
check("active task", task && /^T-\d{4}$/.test(task), task ?? "team/contracts/ACTIVE missing");

if (task) try {
  // 1. Every handoff has a complete contract.
  const dir = join(root, "team", "contracts", task);
  const seats = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort() : [];
  check("builder contract", seats.includes("builder"), `${seats.length} contracts: ${seats.join(", ")}`);
  for (const seat of seats) {
    const c = readContract(root, task, seat);
    const missing = FIELDS.filter((f) => !(c.sections[f] ?? "").trim());
    check(`contract ${seat}`, missing.length === 0, missing.length ? `missing ${missing.join(", ")}` : "5/5 fields");
  }
  const builder = readContract(root, task, "builder");
  const boundary = backticked(builder?.sections.BOUNDARY);
  const doneWhen = backticked(builder?.sections["DONE WHEN"]).filter((c) => /^(npm|node) /.test(c));

  // 2. Everything is committed, on the task branch.
  const dirty = git(["status", "--porcelain=v1", "--untracked-files=all"], root);
  check("clean tree", !dirty, dirty ? dirty.split("\n").join("; ") : "nothing uncommitted");
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], root);
  check("task branch", branch === `task/${task}`, branch);

  // 3. Only the Builder's BOUNDARY and the Lead's files changed since main.
  const base = git(["merge-base", baseRef(root), "HEAD"], root);
  const changed = git(["diff", "--name-only", `${base}..HEAD`], root).split("\n").filter(Boolean);
  const leadFiles = new Set([...SHARED, `team/reviews/${task}.json`]);
  const isLead = (f) => leadFiles.has(f) || f.startsWith(`team/contracts/${task}/`) || f === "team/contracts/ACTIVE";
  const outside = changed.filter((f) => !isLead(f) && !inBoundary(boundary, f));
  check("boundary", outside.length === 0, outside.length ? `outside BOUNDARY: ${outside.join(", ")}` : `${changed.length} files changed, all allowed`);
  check("builder output", changed.some((f) => inBoundary(boundary, f)), boundary.join(", ") || "BOUNDARY empty");

  // 4. A reviewer approved this exact code.
  let review = null;
  try { review = JSON.parse(readFileSync(join(root, "team", "reviews", `${task}.json`), "utf8")); } catch {}
  check("review verdict", review?.task === task && review?.verdict === "approve",
    review ? `${review.verdict} (${review.findings?.length ?? 0} findings)` : `team/reviews/${task}.json missing or not JSON`);
  if (review?.reviewed_commit) {
    let after = null;
    try {
      after = git(["diff", "--name-only", `${review.reviewed_commit}..HEAD`], root).split("\n").filter(Boolean).filter((f) => !isLead(f));
    } catch {}
    check("review is current", after && after.length === 0,
      after === null ? `unknown commit ${review.reviewed_commit}` : after.length ? `code changed after review: ${after.join(", ")}` : `reviewed ${review.reviewed_commit.slice(0, 7)}`);
  }

  // 5. The shared state files record the task.
  for (const f of SHARED) check(`${f} mentions ${task}`, readFileSync(join(root, f), "utf8").includes(task));

  // 6. No read-only seat changed the tree (written by .codex/hooks/tree_watch.mjs).
  const log = join(harnessDir(root), "violations.log");
  const v = existsSync(log) ? readFileSync(log, "utf8").trim() : "";
  check("read-only seats", !v, v ? v.split("\n").join("; ") : "no violations logged");

  // 7. The contract's DONE WHEN commands pass.
  for (const cmd of doneWhen) {
    const r = capture("sh", ["-c", cmd], root);
    const lines = (r.stdout + r.stderr).split("\n").map((l) => l.trim()).filter(Boolean);
    const hits = lines.filter((l) => /^✖|^not ok|Error/.test(l)).slice(0, 2);
    const why = r.status ? " " + (hits.length ? hits : lines.slice(-1)).join(" | ") : "";
    check(`done when: ${cmd}`, r.status === 0, `exit ${r.status}${why}`);
  }
} catch (err) {
  check("harness", false, err.message.split("\n")[0]);
}

for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? "  (" + r.detail + ")" : ""}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `VERIFIER: NOT DONE (${failed} of ${results.length} checks failed)` : `VERIFIER: DONE (${results.length} checks)`);
process.exit(failed ? 1 : 0);
