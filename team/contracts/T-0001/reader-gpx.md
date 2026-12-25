## TASK
Map how GPX files identify dirt and non-dirt trails for T-0001.

## OUTPUT
Return a concise Markdown summary with file and line references, data flow, test coverage, gaps and risks.

## TOOLS
Use read-only commands such as `rg -n`, `cat` and `sed -n`.

## BOUNDARY
Inspect the GPX parser, GPX fixtures and parser tests only. No writes, Git changes or test runs.

## DONE WHEN
Identify the surface field, possible defaults, trail identifiers and representative fixtures. State whether the parser needs a change.
