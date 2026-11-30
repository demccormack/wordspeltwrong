import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ASYMPTOTE,
  countAtElapsed,
  curvePath,
  curvePoints,
  pointAt,
} from "../../app/javascript/lib/asymptote.js";
import { CREPE_LIMIT, flatness } from "../../app/javascript/lib/flatness.js";
import { buildAssets } from "../../script/generate_brand_assets.mjs";

const invert = (y) =>
  CREPE_LIMIT -
  ((y - ASYMPTOTE.axisY) / (ASYMPTOTE.curveBottomY - ASYMPTOTE.axisY)) *
    (CREPE_LIMIT - flatness(0));

test("curve points are derived from the flatness function", () => {
  for (const count of [0, 1, 17, 90, ASYMPTOTE.maxCount]) {
    const [, y] = pointAt(flatness, CREPE_LIMIT, count);
    assert.ok(Math.abs(invert(y) - flatness(count)) < 1e-9);
  }
});

test("curve rises towards, but never touches, either axis", () => {
  const points = curvePoints(flatness, CREPE_LIMIT, ASYMPTOTE.maxCount);
  const margin = ASYMPTOTE.strokeWidth;
  assert.ok(points[0][0] - ASYMPTOTE.axisX > margin);
  for (const [, y] of points)
    assert.ok(y - ASYMPTOTE.axisY > margin, "clear of the asymptote");
  for (let i = 1; i < points.length; i++)
    assert.ok(points[i][1] < points[i - 1][1]);
});

test("progressive plotting extends the same curve over time", () => {
  assert.equal(countAtElapsed(0), 0);
  assert.equal(countAtElapsed(1e9), ASYMPTOTE.maxCount);
  const partial = curvePoints(flatness, CREPE_LIMIT, 40.5);
  const full = curvePoints(flatness, CREPE_LIMIT, ASYMPTOTE.maxCount);
  assert.deepEqual(partial.slice(0, 40), full.slice(0, 40));
  assert.equal(partial.length, 42);
  assert.ok(curvePath(partial).startsWith("M"));
});

test("generated assets are up to date with the generation script", () => {
  for (const [file, content] of Object.entries(buildAssets()))
    assert.equal(
      readFileSync(new URL(`../../${file}`, import.meta.url), "utf8"),
      content,
      `${file} is stale; run node script/generate_brand_assets.mjs`,
    );
});
