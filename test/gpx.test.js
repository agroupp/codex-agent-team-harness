import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseGpx, trackStats } from "../src/gpx.js";

const load = (n) => parseGpx(readFileSync(new URL(`../fixtures/${n}.gpx`, import.meta.url), "utf8"));

test("parses name, surface and points", () => {
  const t = load("ridge-loop");
  assert.equal(t.name, "ridge-loop");
  assert.equal(t.surface, "dirt");
  assert.equal(t.points.length, 5);
});

test("computes distance, gain and max grade", () => {
  const s = trackStats(load("ridge-loop").points);
  assert.ok(Math.abs(s.distanceKm - 0.445) < 0.01);
  assert.equal(s.gainM, 90);
  assert.ok(s.maxGradePct > 22 && s.maxGradePct < 23);
});

test("rejects a GPX without a track", () => {
  assert.throws(() => parseGpx("<gpx></gpx>"), /no <trk>/);
});
