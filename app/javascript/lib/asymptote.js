// Shared plotting configuration for The Asymptote brand mark. The static
// assets (script/generate_assets.mjs) and the animated preloader both
// plot the curve from the organisational flatness function (McCormack's Law
// of Asymptotic Flattening) via these helpers.
export const ASYMPTOTE = {
  size: 64,
  strokeWidth: 4,
  // The horizontal axis is the asymptote at the Crêpe Limit.
  axisX: 10,
  axisY: 10,
  axisEndX: 56,
  axisEndY: 56,
  curveStartX: 20,
  curveEndX: 52,
  curveBottomY: 52,
  maxCount: 150,
  nominalDurationMs: 1000,
  colours: {
    axis: "#6d28d9",
    curve: "#14b8a6",
    iconBackground: "#6d28d9",
    iconAxis: "#ede9fe",
    iconCurve: "#2dd4bf",
  },
};

export function pointAt(flatness, limit, count, config = ASYMPTOTE) {
  const floor = flatness(0);
  const x =
    config.curveStartX +
    (count / config.maxCount) * (config.curveEndX - config.curveStartX);
  const y =
    config.axisY +
    ((limit - flatness(count)) / (limit - floor)) *
      (config.curveBottomY - config.axisY);
  return [x, y];
}

export function curvePoints(flatness, limit, count, config = ASYMPTOTE) {
  const end = Math.min(Math.max(count, 0), config.maxCount);
  const counts = [];
  for (let step = 0; step < end; step++) counts.push(step);
  counts.push(end);
  return counts.map((step) => pointAt(flatness, limit, step, config));
}

const round = (value) => Number(value.toFixed(2));

export function curvePath(points) {
  return points
    .map(([x, y], index) => `${index ? "L" : "M"}${round(x)} ${round(y)}`)
    .join("");
}

export function countAtElapsed(elapsedMs, config = ASYMPTOTE) {
  return Math.min(
    config.maxCount,
    Math.max(0, (elapsedMs / config.nominalDurationMs) * config.maxCount),
  );
}

export function axesMarkup(axisColour, config = ASYMPTOTE) {
  const attributes = `stroke="${axisColour}" stroke-width="${config.strokeWidth}" stroke-linecap="round"`;
  return [
    `<line x1="${config.axisX}" y1="${config.axisY}" x2="${config.axisEndX}" y2="${config.axisY}" ${attributes}/>`,
    `<line x1="${config.axisX}" y1="${config.axisY}" x2="${config.axisX}" y2="${config.axisEndY}" ${attributes}/>`,
  ].join("");
}

export function curveMarkup(path, curveColour, config = ASYMPTOTE) {
  return `<path d="${path}" fill="none" stroke="${curveColour}" stroke-width="${config.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
