#!/usr/bin/env node
// Scripted responses for tests. No model, network or knowledge of trailcheck.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const flag = name => args[args.indexOf(name) + 1];
const input = JSON.parse(readFileSync(0, "utf8").trim().split("\n").at(-1));
const out = flag("--output-last-message");
const role = out.match(/-(\w+)\.json$/)[1];
const mode = process.env.SCENARIO;
assert.equal(args[0], "exec");
assert(args.includes("--ephemeral"));
assert.equal(flag("--sandbox"), role === "builder" ? "workspace-write" : "read-only");
assert.equal(input.request ?? input.contract.request, process.env.ORIGINAL);
assert.equal(JSON.parse(readFileSync(flag("--output-schema"), "utf8")).type, "object");

function simulate() {
  if (role === "lead") {
    const ask = { action: "ask", questions: ["Who uses the label?", "Which tests exist?"],
      files: [], checks: [], reason: "Locate the label" };
    if (mode !== "premature" && input.phase.includes("first")) return ask;
    assert(input.findings.length >= 2 || mode === "premature");
    const files = ["src/label.js", "test/label.test.js"];
    if (input.previous) files.push("src/helper.js");
    return { action: "build", files, questions: [], checks: ["Return the uppercase label"], reason: "Found label" };
  }
  if (role === "reader") {
    assert(!input.files);
    return { answer: "Found label()", evidence: ["src/label.js:1"], gaps: [] };
  }
  if (role === "builder") {
    if (mode === "rescope" && input.contract.files.length === 2)
      return { status: "rescope", summary: "Need src/helper.js" };
    if (mode === "rescope") {
      assert.equal(input.findings.length, 4);
      writeFileSync("src/helper.js", "export const upper = x => x.toUpperCase();\n");
    }
    const wrong = mode === "retry" && input.feedback.length === 0;
    const label = wrong ? "old" : input.feedback.length ? "CORRECTED" : "NEW";
    const revision = mode === "always-reject" ? "// round " + out.match(/(\d+)-builder/)[1] + "\n" : "";
    writeFileSync("src/label.js", revision + `export const label = () => "${label}";\n`);
    if (mode === "outside") writeFileSync("src/unplanned.js", "throw Error();\n");
    writeFileSync("test/label.test.js", 'import { label } from "../src/label.js";\nif (label() === "old") throw Error("old");\n');
    return { status: "ready", summary: "Builder private notes" };
  }
  assert.equal(role, "reviewer");
  assert(!JSON.stringify(input).includes("private notes"));
  assert(!input.findings && !input.feedback && !input.reason);
  assert(input.checks.length && input.tests.includes("pass") && input.commit !== input.base);
  const first = !readFileSync("src/label.js", "utf8").includes("CORRECTED");
  if ((first && mode === "reject") || mode === "always-reject")
    return { verdict: "changes_requested", findings: ["Fix the label"] };
  if (mode === "invalid") return { verdict: "looks_good", findings: [] };
  return { verdict: "approve", findings: [] };
}
writeFileSync(out, JSON.stringify(simulate()));
