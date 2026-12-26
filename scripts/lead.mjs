import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const request = await terminal.question("What should change? ");
terminal.close();

if (!request.trim()) throw new Error("Describe the change you want.");

const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], {
  encoding: "utf8"
}).trim();
const task = mkdtempSync(join(gitDir, "task-"));
writeFileSync(join(task, "request.txt"), request);
console.log("Request saved in", task);
