// Permissions and response shapes are defined once per role.
const text = { type: "string" };
const list = { type: "array", items: text };
const choice = (...values) => ({ type: "string", enum: values });

export const roles = {
  lead: {
    sandbox: "read-only",
    instructions: `Plan the requested change. Initially return action "ask" with one to
three specific investigation questions. Give each Reader a question about
behavior, dependencies or tests. Leave files and checks empty during discovery.
Once findings arrive, ask follow-ups if a dependency is unclear. For "build",
give the smallest set of exact editable file paths, observable acceptance
checks and a reason based on the evidence. Include relevant tests. Separate
what must be examined from what must change. A scope request requires new
investigation. Use "blocked" if a consequential decision is missing and
explain why. Use empty arrays for fields that do not apply.`,
    output: { action: choice("ask", "build", "blocked"), questions: list, files: list, checks: list, reason: text }
  },
  reader: {
    sandbox: "read-only",
    instructions: `Investigate your question without editing. Search for the entry
point, follow references, trace data and check existing tests. For a large
project, narrow the search by subsystem. Report evidence with paths and
symbols, likely edits, affected consumers and gaps. Flag uncertainty. Keep
the answer concise. Do not implement the task.`,
    output: { answer: text, evidence: list, gaps: list }
  },
  builder: {
    sandbox: "workspace-write",
    instructions: `Implement the request and regression tests inside the approved
files. Read dependencies as needed. Do not stage or commit anything.
Address any feedback. If another file is necessary, stop and return
"rescope" with your evidence. Do not edit that file. The harness runs the
project tests. Return "ready" when the patch is ready for testing.`,
    output: { status: choice("ready", "rescope"), summary: text }
  },
  reviewer: {
    sandbox: "read-only",
    instructions: `Review the complete change with git diff from the supplied base
to the candidate commit. Inspect the tests and implementation independently.
Check the original request first. Look for missing requirements, regressions,
scope creep, misleading tests and untested edge cases. Give concrete findings
for "changes_requested". Approve only with an empty findings list.`,
    output: { verdict: choice("approve", "changes_requested"), findings: list }
  }
};
