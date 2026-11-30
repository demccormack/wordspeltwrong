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
import {
  FIGURES,
  figurePoints,
} from "../../app/javascript/lib/flatness_figures.js";
import { CREPE_LIMIT, flatness } from "../../app/javascript/lib/flatness.js";
import { PNG_ICONS, buildAssets } from "../../script/generate_brand_assets.mjs";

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

test("plotted coordinates match independently calculated values", () => {
  // y = axisY + 42 × 0.99^count, because the plot spans 270 mPc over 42 units.
  const [startX, startY] = pointAt(flatness, CREPE_LIMIT, 0);
  assert.equal(startX, 20);
  assert.ok(Math.abs(startY - 52) < 1e-9);
  const [endX, endY] = pointAt(flatness, CREPE_LIMIT, 150);
  assert.equal(endX, 52);
  assert.ok(Math.abs(endY - 19.30097506403217) < 1e-9);
});

test("figures plot known flatness values at known positions", () => {
  const [approach] = [FIGURES.approach];
  const points = figurePoints(flatness, CREPE_LIMIT, approach);
  assert.deepEqual(points[0], [70, 165]);
  const last = points.at(-1);
  assert.equal(last[0], 570);
  // 1000 − 270 × 0.99^400 = 995.1…
  assert.ok(Math.abs(last[1] - 32.4233246921311) < 1e-9);
  const both = figurePoints(flatness, CREPE_LIMIT, FIGURES.bothDomains);
  assert.equal(both[0][0], 95);
  // flatness(−200) = −1015.23104371…
  assert.ok(Math.abs(both[0][1] - (30 + 2015.2310437104694 * 0.085)) < 1e-9);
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

test("PNG icons exist at their declared sizes", () => {
  for (const [file, { size }] of Object.entries(PNG_ICONS)) {
    const png = readFileSync(new URL(`../../${file}`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), "PNG", file);
    assert.equal(png.readUInt32BE(16), size, `${file} width`);
    assert.equal(png.readUInt32BE(20), size, `${file} height`);
  }
});
