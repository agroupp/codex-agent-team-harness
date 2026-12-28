import { test } from "node:test";
import assert from "node:assert/strict";
import { run } from "../src/cli.js";

test("prints one row per track", () => {
  const out = run(["--feed", "fixtures/conditions-dry.json",
    "fixtures/ridge-loop.gpx", "fixtures/river-path.gpx", "fixtures/pine-traverse.gpx"]);
  assert.match(out, /conditions for 2026-06-01/);
  assert.match(out, /ridge-loop .* steep/);
  assert.match(out, /river-path .* open/);
  assert.match(out, /pine-traverse .* open/);
});

test("storm report explains both dirt closures and leaves the paved trail open", () => {
  const out = run(["--feed", "fixtures/conditions-storm.json",
    "fixtures/ridge-loop.gpx", "fixtures/river-path.gpx", "fixtures/pine-traverse.gpx"]);
  assert.match(out, /^ridge-loop .* closed +31 mm of rain in 24 hours$/m);
  assert.match(out, /^river-path .* open$/m);
  assert.match(out, /^pine-traverse .* closed +31 mm of rain in 24 hours$/m);
});

test("needs --feed and at least one track", () => {
  assert.throws(() => run(["fixtures/ridge-loop.gpx"]), /usage/);
});

test("uses each trail's own rainfall", () => {
  const out = run(["--feed","fixtures/conditions-mixed.json","fixtures/ridge-loop.gpx",
      "fixtures/river-path.gpx","fixtures/pine-traverse.gpx"]);
  assert.match(out, /^ridge-loop .* steep +max grade 22%$/m);
  assert.match(out, /^pine-traverse .* closed +31 mm of rain in 24 hours$/m);
  assert.match(out, /^river-path .* open$/m);
});
