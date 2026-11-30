// Regenerates The Asymptote brand assets and flatness figures from the organisational flatness
// function. Usage: node script/generate_brand_assets.mjs [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ASYMPTOTE,
  axesMarkup,
  curveMarkup,
  curvePath,
  curvePoints,
} from "../app/javascript/lib/asymptote.js";
import {
  FIGURES,
  figurePoints,
} from "../app/javascript/lib/flatness_figures.js";
import {
  CLASSIFICATION_BANDS,
  CREPE_LIMIT,
  flatness,
} from "../app/javascript/lib/flatness.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { size, colours } = ASYMPTOTE;
const finalPath = curvePath(
  curvePoints(flatness, CREPE_LIMIT, ASYMPTOTE.maxCount),
);
const svg = (body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}">${body}</svg>\n`;

const figurePartial = (figure) =>
  `<path d="${curvePath(figurePoints(flatness, CREPE_LIMIT, figure))}" fill="none" stroke="#6d28d9" stroke-width="4"/>\n`;

const formatBound = (value) => value.toLocaleString("en-GB").replace("-", "−");

export function classificationRows() {
  const limitRow = `<tr><td class="p-2">${formatBound(CREPE_LIMIT)}</td><td class="p-2">Theoretical perfect pancake (unattainable)</td></tr>\n`;
  return (
    limitRow +
    CLASSIFICATION_BANDS.map((band, index) => {
      const range = Number.isFinite(band.min)
        ? `${formatBound(band.min)}–&lt;${formatBound(index ? CLASSIFICATION_BANDS[index - 1].min : CREPE_LIMIT)}`
        : `Below ${formatBound(CLASSIFICATION_BANDS[index - 1].min)}`;
      return `<tr><td class="p-2">${range}</td><td class="p-2">${band.name}</td></tr>\n`;
    }).join("")
  );
}

export function buildAssets() {
  return {
    "app/views/pages/_classification_rows.html.erb": classificationRows(),
    "app/views/pages/_flatness_approach_curve.html.erb": figurePartial(
      FIGURES.approach,
    ),
    "app/views/pages/_flatness_both_domains_curve.html.erb": figurePartial(
      FIGURES.bothDomains,
    ),
    "app/assets/images/asymptote.svg": svg(
      axesMarkup(colours.axis) + curveMarkup(finalPath, colours.curve),
      "wordspeltwrong.io",
    ),
    "public/icon.svg": svg(
      `<rect width="${size}" height="${size}" rx="14" fill="${colours.iconBackground}"/>` +
        axesMarkup(colours.iconAxis) +
        curveMarkup(finalPath, colours.iconCurve),
      "wordspeltwrong.io",
    ),
    "app/views/shared/_asymptote_preloader_mark.html.erb": `<svg class="h-full w-full" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">${axesMarkup(colours.axis)}<path data-preloader-target="curve" d="" fill="none" stroke="${colours.curve}" stroke-width="${ASYMPTOTE.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  let stale = false;
  for (const [file, content] of Object.entries(buildAssets())) {
    const path = resolve(root, file);
    if (check) {
      if (readFileSync(path, "utf8") !== content) {
        console.error(`${file} is out of date`);
        stale = true;
      }
    } else {
      writeFileSync(path, content);
      console.log(`Wrote ${file}`);
    }
  }
  if (stale) process.exit(1);
}
