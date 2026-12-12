#!/usr/bin/env node
// Stop: when the Lead writes "TASK COMPLETE: T-nnnn", the Verifier decides, not the agent.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { capture, repoRoot } from "../../scripts/lib/harness.mjs";

const input = JSON.parse(readFileSync(0, "utf8"));
const claim = /TASK COMPLETE:\s*(T-\d{4})/.exec(input.last_assistant_message ?? "");
if (!claim) { console.log("{}"); process.exit(0); }

const root = repoRoot(input.cwd);
const r = capture(process.execPath, [join(root, "scripts", "verify.mjs")], root);
if (r.status === 0) { console.log(JSON.stringify({ systemMessage: `Verifier passed for ${claim[1]}.` })); process.exit(0); }

const fails = r.stdout.split("\n").filter((l) => l.startsWith("FAIL")).join("\n");
console.log(JSON.stringify(input.stop_hook_active
  ? { systemMessage: `Verifier still fails for ${claim[1]} after one retry. Handing back to you.\n${fails}` }
  : { decision: "block", reason: `The Verifier says ${claim[1]} is not done:\n${fails}\nFix these, run node scripts/verify.mjs, and only then write TASK COMPLETE: ${claim[1]}.` }));
