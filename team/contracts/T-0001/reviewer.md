## TASK
Independently review T-0001 against `team/contracts/T-0001/builder.md`. Read that contract first. Assess the implementation and tests against every requirement.

## OUTPUT
Return only JSON matching `.codex/review.schema.json` with task T-0001, reviewed_commit from HEAD, verdict approve or changes_requested, and a findings array. Cite file and line for any defect.

## TOOLS
Run `git diff main...HEAD`, `git rev-parse HEAD` and `npm test`. Read relevant source, fixtures and tests as needed.

## BOUNDARY
Read-only review. No file edits, Git state changes or installs. Distinguish Lead records under team/ from the builder's allowed paths.

## DONE WHEN
Check the builder boundary, every acceptance condition, behavior of pre-existing rules, report output and regression coverage. Return the verdict for the exact commit reviewed.
