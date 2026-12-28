import { test } from "node:test";
import assert from "node:assert/strict";
import { assess } from "../src/report.js";

const flat = { distanceKm: 1, gainM: 0, maxGradePct: 2 };
const steep = { distanceKm: 1, gainM: 90, maxGradePct: 22 };

test("operator closure wins", () => {
  assert.deepEqual(assess({ surface: "paved" }, flat, { closed: true, reason: "bridge out" }),
    { status: "closed", note: "bridge out" });
});

test("operator closure keeps its reason even when rain would close a dirt trail", () => {
  const conditions = { closed: true, reason: "bridge out", rain24hMm: 31 };
  assert.deepEqual(assess({ surface: "dirt" }, flat, conditions),
    { status: "closed", note: "bridge out" });
});

test("dirt stays open just below 25 mm of rain", () => {
  assert.deepEqual(assess({ surface: "dirt" }, flat, { rain24hMm: 24.9 }),
    { status: "open", note: "" });
});

for (const rain24hMm of [25, 26, 31]) {
  test(`dirt closes at ${rain24hMm} mm of rain in 24 hours`, () => {
    assert.deepEqual(assess({ surface: "dirt" }, flat, { rain24hMm }),
      { status: "closed", note: `${rain24hMm} mm of rain in 24 hours` });
  });
}

test("heavy rain leaves non-dirt trails unchanged", () => {
  assert.deepEqual(assess({ surface: "paved" }, flat, { rain24hMm: 31 }),
    { status: "open", note: "" });
  assert.deepEqual(assess({ surface: "gravel" }, steep, { rain24hMm: 31 }),
    { status: "steep", note: "max grade 22%" });
});

test("steep track", () => {
  assert.equal(assess({ surface: "dirt" }, steep, {}).status, "steep");
});

test("open track with no conditions", () => {
  assert.equal(assess({ surface: "paved" }, flat).status, "open");
});
