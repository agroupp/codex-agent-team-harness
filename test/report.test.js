import { test } from "node:test";
import assert from "node:assert/strict";
import { assess } from "../src/report.js";

const flat = { distanceKm: 1, gainM: 0, maxGradePct: 2 };
const steep = { distanceKm: 1, gainM: 90, maxGradePct: 22 };

test("operator closure wins", () => {
  assert.deepEqual(assess({ surface: "paved" }, flat, { closed: true, reason: "bridge out" }),
    { status: "closed", note: "bridge out" });
});

test("steep track", () => {
  assert.equal(assess({ surface: "dirt" }, steep, {}).status, "steep");
});

test("open track with no conditions", () => {
  assert.equal(assess({ surface: "paved" }, flat).status, "open");
});
