import { Controller } from "@hotwired/stimulus";
import { Theme } from "lib/theme";

// Light/dark switch. Defaults to the system setting until the visitor clicks it.
export default class extends Controller {
  connect() {
    this.render(Theme.apply());
    this.stopWatching = Theme.watch((theme) => this.render(theme));
  }

  disconnect() {
    this.stopWatching?.();
  }

  toggle() {
    Theme.toggle();
    this.render(Theme.current());
  }

  render(theme) {
    const next = theme === "dark" ? "light" : "dark";
    this.element.setAttribute("aria-label", `Switch to ${next} mode`);
    this.element.title = `Switch to ${next} mode`;
  }
}
