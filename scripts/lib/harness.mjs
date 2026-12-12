// Shared helpers for the Verifier, the seat runner and the Codex hooks.
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const FIELDS = ["TASK", "OUTPUT", "TOOLS", "BOUNDARY", "DONE WHEN"];
export const TEAM = "team"; // everything the seats share lives here
export const SHARED = ["team/PLAN.md", "team/DECISIONS.md", "team/PROGRESS.md"];

// Capture output through temp files, not pipes: inside the Codex Linux sandbox,
// a spawnSync with piped stdio fails with EPERM.
export function capture(cmd, args, cwd) {
  const dir = mkdtempSync(join(tmpdir(), "harness-"));
  const outFd = openSync(join(dir, "out"), "w");
  const errFd = openSync(join(dir, "err"), "w");
  const r = spawnSync(cmd, args, { cwd, stdio: ["ignore", outFd, errFd] });
  closeSync(outFd);
  closeSync(errFd);
  const stdout = readFileSync(join(dir, "out"), "utf8");
  const stderr = readFileSync(join(dir, "err"), "utf8");
  rmSync(dir, { recursive: true, force: true });
  if (r.error) throw r.error;
  return { status: r.status, stdout, stderr };
}

export function git(args, cwd) {
  const r = capture("git", args, cwd);
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.trim()}`);
  return r.stdout.trim();
}
export const repoRoot = (cwd = process.cwd()) => git(["rev-parse", "--show-toplevel"], cwd);
export const harnessDir = (root) => join(git(["rev-parse", "--absolute-git-dir"], root), "codex-harness");

export function activeTask(root) {
  const p = join(root, "team", "contracts", "ACTIVE");
  return existsSync(p) ? readFileSync(p, "utf8").trim() : null;
}

// team/contracts/<TASK-ID>/<seat>.md -> { path, text, sections: { TASK, OUTPUT, ... } }
export function readContract(root, task, seat) {
  const path = join(root, "team", "contracts", task, `${seat}.md`);
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  const sections = {};
  let current = null;
  for (const line of text.split("\n")) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { current = h[1].toUpperCase(); sections[current] = ""; continue; }
    if (current) sections[current] += line + "\n";
  }
  return { path, text, sections };
}

export const backticked = (s = "") => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
export const inBoundary = (boundary, file) =>
  boundary.some((b) => (b.endsWith("/") ? file.startsWith(b) : file === b));
