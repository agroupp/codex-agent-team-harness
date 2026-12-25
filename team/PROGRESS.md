# Progress

## Now

- Nothing in progress.

## Findings

### T-0001 · Implementation and checks

- All 8 baseline tests passed. The builder saw the new threshold and storm tests fail before adding the rule. All 14 tests now pass.
- The Lead confirmed the builder changed only `src/report.js`, `test/report.test.js` and `test/cli.test.js`. The working tree was clean at review.
- In the storm report, both dirt trails showed `closed` with `31 mm of rain in 24 hours`. In the dry report, ridge-loop remained steep and pine-traverse remained open. Paved river-path stayed open in both reports.

### T-0001 · GPX reader

- `parseGpx` in `src/gpx.js:4–12` trims `<name>` and `<type>` into `name` and `surface`, defaulting to `unnamed` and `unknown`. It preserves case. No parser change is needed.
- `fixtures/ridge-loop.gpx:4–5` and `fixtures/pine-traverse.gpx:4–5` identify dirt trails. `fixtures/river-path.gpx:4–5` identifies a paved trail.
- `test/gpx.test.js:8–13` checks the dirt surface and trail name. Paved and missing types lack parser assertions. Use `surface === "dirt"` so unknown and other surfaces remain unaffected.

### T-0001 · Feed reader

- `src/feed.js:5–14` parses local JSON and checks only top-level types. `conditionsFor` returns `feed.trails[trailName] ?? {}`. Missing entries or rainfall should leave existing behavior unchanged.
- `src/cli.js:12–18` passes the entry keyed by `track.name` directly to `assess`. No loader change is needed.
- `fixtures/conditions-dry.json:5–15` and `fixtures/conditions-storm.json:5–15` supply numeric `rain24hMm` values of 0 and 31 mm over 24 hours. Both set `closed: false`, which must still allow rain closures.
- `test/cli.test.js:5–12` covers only dry conditions. `test/report.test.js:8–19` lacks rainfall cases. Use the storm fixture for output and direct tests for the inclusive threshold. Preserve operator precedence and evaluate rain before steepness (`src/report.js:4–9`).

### T-0001 · Report and tests reader

- `src/cli.js:15–18` passes each track, stats and named conditions to `assess`. `formatRow` already prints the returned status and note (`src/report.js:12–19`).
- `src/report.js:4–9` currently checks operator closure, then steep grade, then defaults to open. Preserve the operator reason when rain also applies. Evaluate dirt rain closure before grade so steep dirt trails close too.
- `test/report.test.js:8–19` covers operator closure, steep grade and missing conditions. Add checks for dirt at 24.9, 25 and 31 mm, paved trails in heavy rain, and simultaneous operator and rain closure.
- `test/cli.test.js:5–16` covers dry output and usage. `fixtures/conditions-storm.json:5–15` supplies 31 mm for all three tracks. Assert rain notes for ridge-loop and pine-traverse and an unchanged open row for paved river-path.

## Done

- 2026-12-25 · T-0001 · Dirt trails close at 25 mm or more of rain in 24 hours. The independent reviewer approved `b0ab068` without findings. The Lead committed the verdict in `2b1486c`. All 18 Verifier checks passed, including all 14 tests.

## Blocked

- None.
