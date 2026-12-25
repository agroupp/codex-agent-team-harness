## TASK
Trace how the conditions feed supplies 24-hour rainfall for T-0001.

## OUTPUT
Return a concise Markdown summary with file and line references, data flow, test coverage, gaps and risks.

## TOOLS
Use read-only commands such as `rg -n`, `cat` and `sed -n`.

## BOUNDARY
Inspect the feed loader, JSON fixtures, feed call sites and related tests only. No writes, Git changes or test runs.

## DONE WHEN
Identify how to look up conditions, rainfall units and type, missing data behavior and any need for loader changes.
