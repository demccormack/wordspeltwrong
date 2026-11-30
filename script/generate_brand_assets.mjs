// Regenerates The Asymptote brand assets and flatness figures from the organisational flatness
// function. Usage: node script/generate_brand_assets.mjs [--check | --png]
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
  figureY,
} from "../app/javascript/lib/flatness_figures.js";
import {
  CLASSIFICATION_BANDS,
  CREPE_LIMIT,
  DECAY_FACTOR,
  SUBPANCAKE_THRESHOLD,
  INITIAL_THICKNESS,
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

const annotationAttributes = (fill) => `font-size="13" fill="${fill}"`;

function approachAnnotations() {
  const figure = FIGURES.approach;
  const limitY = figureY(flatness, CREPE_LIMIT, figure, CREPE_LIMIT);
  const startY = figureY(flatness, CREPE_LIMIT, figure, flatness(0));
  return (
    `<path d="M${figure.axisX} ${limitY}H${figure.xEnd}" stroke="#c2410c" stroke-dasharray="6 5"/>\n` +
    `<text x="75" y="${limitY - 6}" ${annotationAttributes("#9a3412")}>Crêpe Limit: ${formatBound(CREPE_LIMIT)} mPc</text>\n` +
    `<text x="40" y="${startY + 4}" ${annotationAttributes("#475569")}>T₀</text>\n`
  );
}

function bothDomainsAnnotations() {
  const figure = FIGURES.bothDomains;
  const limitY = figureY(flatness, CREPE_LIMIT, figure, CREPE_LIMIT);
  const thresholdY = figureY(
    flatness,
    CREPE_LIMIT,
    figure,
    SUBPANCAKE_THRESHOLD,
  );
  return (
    `<path d="M${figure.axisX} ${limitY}H${figure.xEnd} M${figure.axisX} ${thresholdY}H${figure.xEnd}" stroke="#94a3b8" stroke-dasharray="6 5"/>\n` +
    `<text x="8" y="${limitY + 4}" ${annotationAttributes("#475569")}>${formatBound(CREPE_LIMIT)}</text>\n` +
    `<text x="40" y="${thresholdY + 4}" ${annotationAttributes("#475569")}>${formatBound(SUBPANCAKE_THRESHOLD)}</text>\n` +
    `<text x="80" y="${thresholdY + 20}" font-size="12" fill="#9a3412">Subpancake territory</text>\n`
  );
}

const iconMark =
  axesMarkup(colours.iconAxis) + curveMarkup(finalPath, colours.iconCurve);

// PNG sources: iOS and maskable icons are full-bleed squares, as the platform
// applies its own mask. Maskable content is scaled into the 80% safe zone.
export const PNG_ICONS = {
  "public/apple-touch-icon.png": {
    size: 180,
    svg: svg(
      `<rect width="${size}" height="${size}" fill="${colours.iconBackground}"/>${iconMark}`,
      "wordspeltwrong.io",
    ),
  },
  "public/icon-192.png": { size: 192, svg: null },
  "public/icon-512.png": { size: 512, svg: null },
  "public/icon-512-maskable.png": {
    size: 512,
    svg: svg(
      `<rect width="${size}" height="${size}" fill="${colours.iconBackground}"/><g transform="translate(${size * 0.1} ${size * 0.1}) scale(0.8)">${iconMark}</g>`,
      "wordspeltwrong.io",
    ),
  },
};

export function buildAssets() {
  return {
    "app/views/pages/_flatness_approach_annotations.html.erb":
      approachAnnotations(),
    "app/views/pages/_flatness_both_domains_annotations.html.erb":
      bothDomainsAnnotations(),
    "config/flatness_constants.json":
      JSON.stringify(
        {
          limit: formatBound(CREPE_LIMIT),
          decay: String(DECAY_FACTOR),
          initialThickness: String(INITIAL_THICKNESS),
        },
        null,
        2,
      ) + "\n",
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
      `<rect width="${size}" height="${size}" rx="14" fill="${colours.iconBackground}"/>${iconMark}`,
      "wordspeltwrong.io",
    ),
    "app/views/shared/_asymptote_preloader_mark.html.erb": `<svg class="h-full w-full" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">${axesMarkup(colours.axis)}<path data-preloader-target="curve" d="" fill="none" stroke="${colours.curve}" stroke-width="${ASYMPTOTE.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`,
  };
}

async function writePngs() {
  const { Resvg } = await import("@resvg/resvg-js");
  const assets = buildAssets();
  for (const [file, icon] of Object.entries(PNG_ICONS)) {
    const source = icon.svg ?? assets["public/icon.svg"];
    const png = new Resvg(source, {
      fitTo: { mode: "width", value: icon.size },
    })
      .render()
      .asPng();
    writeFileSync(resolve(root, file), png);
    console.log(`Wrote ${file}`);
  }
}

if (
  process.argv[1] === fileURLToPath(import.meta.url) &&
  process.argv.includes("--png")
) {
  await writePngs();
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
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
