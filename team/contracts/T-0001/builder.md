## TASK
Implement T-0001. Close a dirt trail when its conditions report `rain24hMm >= 25`. Explain the rain closure in the report. Preserve other closure rules and reasons, existing output formats and all behavior on non-dirt trails.

## OUTPUT
Provide the report change and regression tests. Return changed paths, the test command and result, and any points for the reviewer.

## TOOLS
Read the code, fixtures and findings in team/PROGRESS.md. Edit only the files below and run `npm test`. Leave staging and commits to the Lead.

## BOUNDARY
- `src/report.js`
- `test/report.test.js`
- `test/cli.test.js`

## DONE WHEN
- Rain alone closes dirt trails at exactly 25 mm and above in 24 hours. Below 25 mm it has no effect.
- Non-dirt trails retain their existing status and reasons, including in heavy rain.
- The report identifies rain as a reason and retains any other applicable reasons.
- Tests isolate below-threshold, exact-threshold, above-threshold and non-dirt behavior and check the reported reason.
- `npm test` passes.
