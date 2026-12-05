import { Controller } from "@hotwired/stimulus";
import {
  CLASSIFICATIONS,
  DEFAULT_PERFORMANCE,
  EXPECTED_PERFORMANCE,
  classifyPerformance,
  formatPerformance,
} from "lib/kpi";
import {
  DIAL,
  MAX_VALUE,
  arcPath,
  clampValue,
  needleRotation,
  offsetToValue,
  polar,
} from "lib/kpi_gauge";

const SVG_NS = "http://www.w3.org/2000/svg";
const OUTER = 170;
const INNER = 140;

const svg = (tag, attributes = {}) => {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) =>
    element.setAttribute(name, value),
  );
  return element;
};

// The instrument itself is the input: drag or tap the dial, or use the keyboard.
export default class extends Controller {
  static targets = ["slider", "dial", "needle", "readout", "classification"];
  static values = { level: { type: Number, default: DEFAULT_PERFORMANCE } };

  connect() {
    this.bands = [];
    this.buildDial();
    this.render();
  }

  buildDial() {
    const parts = [];
    CLASSIFICATIONS.forEach((band) => {
      const path = svg("path", {
        d: arcPath(
          Math.max(0, band.min - 0.5),
          Math.min(MAX_VALUE, band.max + 0.5),
          OUTER,
          INNER,
        ),
        fill: band.colour,
      });
      path.style.transition = "opacity 0.3s";
      this.bands.push({ band, path });
      parts.push(path);
    });

    for (let value = 0; value <= MAX_VALUE; value += 5) {
      const major = value % 50 === 0;
      const medium = value % 10 === 0;
      const length = major ? 22 : medium ? 14 : 8;
      const from = polar(INNER - 4, value);
      const to = polar(INNER - 4 - length, value);
      parts.push(
        svg("line", {
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          stroke: "currentColor",
          "stroke-width": major ? 3 : 1.5,
          "stroke-linecap": "round",
          opacity: major ? 0.9 : 0.5,
        }),
      );
      if (major) {
        const position = polar(INNER - 42, value);
        const label = svg("text", {
          x: position.x,
          y: position.y + 5,
          "text-anchor": "middle",
          "font-size": 15,
          "font-weight": 700,
          fill: "currentColor",
        });
        label.textContent = value;
        parts.push(label);
      }
    }

    const star = polar(OUTER + 14, EXPECTED_PERFORMANCE);
    const expected = svg("text", {
      x: star.x,
      y: star.y + 6,
      "text-anchor": "middle",
      "font-size": 18,
      fill: "currentColor",
    });
    expected.textContent = "★";
    parts.push(expected);

    this.dialTarget.replaceChildren(...parts);
  }

  press(event) {
    event.preventDefault();
    this.sliderTarget.focus();
    this.sliderTarget.setPointerCapture?.(event.pointerId);
    this.dragging = true;
    this.moveTo(event);
  }

  drag(event) {
    if (this.dragging) this.moveTo(event);
  }

  release(event) {
    this.dragging = false;
    this.sliderTarget.releasePointerCapture?.(event.pointerId);
  }

  moveTo(event) {
    const rect = this.dialTarget.ownerSVGElement.getBoundingClientRect();
    const scale = rect.width / DIAL.width;
    const dx = (event.clientX - rect.left) / scale - DIAL.cx;
    const dy = DIAL.cy - (event.clientY - rect.top) / scale;
    this.levelValue = offsetToValue(dx, dy);
  }

  key(event) {
    const steps = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    };
    if (event.key in steps) {
      this.levelValue = clampValue(this.levelValue + steps[event.key]);
    } else if (event.key === "Home") {
      this.levelValue = 0;
    } else if (event.key === "End") {
      this.levelValue = MAX_VALUE;
    } else {
      return;
    }
    event.preventDefault();
  }

  levelValueChanged() {
    if (this.bands) this.render();
    this.dispatch("change", { detail: { value: this.levelValue } });
  }

  render() {
    const value = this.levelValue;
    const { name } = classifyPerformance(value);
    this.needleTarget.style.transform = `rotate(${needleRotation(value)}deg)`;
    this.readoutTarget.textContent = formatPerformance(value);
    this.classificationTarget.textContent = name;
    this.sliderTarget.setAttribute("aria-valuenow", value);
    this.sliderTarget.setAttribute(
      "aria-valuetext",
      `${formatPerformance(value)}, ${name}`,
    );
    this.bands.forEach(({ band, path }) => {
      path.style.opacity = value >= band.min && value <= band.max ? 1 : 0.45;
    });
  }
}
