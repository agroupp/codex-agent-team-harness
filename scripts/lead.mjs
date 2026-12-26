import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";

async function ask() {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question("What should change? ");
  } finally {
    terminal.close();
  }
}

const request = process.stdin.isTTY ? await ask() : readFileSync(0, "utf8").replace(/\r?\n$/, "");

if (!request.trim()) throw new Error("Describe the change you want.");

const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], {
  encoding: "utf8"
}).trim();
const task = mkdtempSync(join(gitDir, "task-"));
writeFileSync(join(task, "request.txt"), request);
console.log("Request saved in", task);

try {
  const { runTeam } = await import("./team.mjs");
  await runTeam(task);
} catch (error) {
  console.error("Task stopped:", error.message);
  process.exitCode = 1;
}
