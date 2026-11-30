import { Controller } from "@hotwired/stimulus";
import {
  ASYMPTOTE,
  countAtElapsed,
  curvePath,
  curvePoints,
} from "lib/asymptote";
import { CREPE_LIMIT, flatness } from "lib/flatness";

export default class extends Controller {
  static targets = ["curve"];

  connect() {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) {
      this.draw(ASYMPTOTE.maxCount);
      return;
    }
    const start = performance.now();
    const frame = (now) => {
      const count = countAtElapsed(now - start);
      this.draw(count);
      if (count < ASYMPTOTE.maxCount)
        this.frame = window.requestAnimationFrame(frame);
    };
    this.frame = window.requestAnimationFrame(frame);
  }

  disconnect() {
    window.cancelAnimationFrame(this.frame);
  }

  draw(count) {
    this.curveTarget.setAttribute(
      "d",
      curvePath(curvePoints(flatness, CREPE_LIMIT, count)),
    );
  }
}
