# Decisions

Newest first. One entry per decision: date, task, decision, why.

- 2026-12-25 · T-0001 · Test 24.9, 25 and 31 mm directly to catch rounding and threshold errors. Use the storm fixture to check the printed reason for both dirt trails alongside a paved trail.
- 2026-12-25 · T-0001 · Include the measured rainfall and 24-hour period in the note so readers can see why a trail closed.
- 2026-12-25 · T-0001 · Check rain after operator closures and before steep grade. This preserves the operator's reason and ensures steep dirt trails show a closure when rainfall reaches the threshold.
- 2026-12-25 · T-0001 · Apply the inclusive threshold only to `surface === "dirt"` in `assess`. The GPX parser and feed already provide the needed fields, and the existing formatter prints the note.
