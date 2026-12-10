import { Controller } from "@hotwired/stimulus";
import { VisitorStore } from "lib/visitor_store";
import {
  CONFIDENCE_LEVELS,
  DAILY_ALLOWANCE,
  DEFAULT_PERFORMANCE,
  availableSuggestions,
  canLocateKey,
  capacityPercent,
  findKeyByName,
  keyById,
  keyStats,
  normaliseKeyName,
  remainingToday,
  completeKpi,
  totalIndicated,
} from "lib/kpi";
import { localDay } from "lib/flatness";
import { loadOnboardedVisitor } from "lib/kpi_view";
import { cameFrom } from "lib/navigation";

const LIMIT_MESSAGE =
  "You have reached your maximum key location capacity. Please direct your strategic attention towards an existing key.";

const newId = (prefix) =>
  `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;

const choiceClasses =
  "block rounded-xl border border-brand-100 bg-surface p-3 font-semibold break-words transition peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600 hover:bg-brand-50";

// One workflow serves every entry point: ?key=<id> skips key location and ?from=
// (handled server-side) decides which return action is prominent.
export default class extends Controller {
  static targets = [
    "step",
    "progress",
    "progressBar",
    "progressFill",
    "stepLabel",
    "back",
    "cancel",
    "existingBlock",
    "existingKeys",
    "newKeyBlock",
    "keyInput",
    "suggestions",
    "limitMessage",
    "locationError",
    "keyName",
    "gauge",
    "endorsementOptions",
    "endorsementError",
    "submitButton",
    "celebrationTotal",
    "celebrationCapacity",
    "celebrationRemaining",
    "another",
  ];

  connect() {
    this.state = loadOnboardedVisitor();
    if (!this.state) return;
    this.renderEndorsementOptions();
    this.element.hidden = false;
    this.begin(new URLSearchParams(window.location.search).get("key"));
  }

  begin(presetKeyId = null) {
    this.state = VisitorStore.load() || this.state;
    const preset =
      presetKeyId && keyById(this.state.kpis, presetKeyId) ? presetKeyId : null;
    this.attempt = {
      id: newId("kpi"),
      location: preset ? { keyId: preset } : null,
      indication: DEFAULT_PERFORMANCE,
      endorsement: null,
      completed: false,
    };
    this.submitting = false;
    this.steps = preset
      ? ["indicate", "endorse"]
      : ["locate", "indicate", "endorse"];
    this.stepIndex = 0;
    this.resetInputs();

    if (remainingToday(this.state.kpis, localDay()) === 0) {
      this.showPanel("exhausted");
      return;
    }
    this.renderKeyChoices();
    this.show();
  }

  resetInputs() {
    this.keyInputTarget.value = "";
    this.locationErrorTarget.textContent = "";
    this.endorsementErrorTarget.textContent = "";
    this.submitButtonTarget.disabled = false;
    this.element
      .querySelectorAll('input[type="radio"]')
      .forEach((radio) => (radio.checked = false));
    this.gaugeTarget.setAttribute(
      "data-kpi-gauge-level-value",
      DEFAULT_PERFORMANCE,
    );
  }

  renderEndorsementOptions() {
    this.endorsementOptionsTarget.replaceChildren(
      ...CONFIDENCE_LEVELS.map(({ level, name }) => {
        const label = document.createElement("label");
        label.className = "block cursor-pointer";
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "confidence";
        input.value = level;
        input.className = "peer sr-only";
        input.dataset.action = "change->kpi-workflow#endorsementChosen";
        const card = document.createElement("span");
        card.className = choiceClasses;
        card.textContent = name;
        label.append(input, card);
        return label;
      }),
    );
  }

  renderKeyChoices() {
    const { kpis } = this.state;
    const stats = keyStats(kpis);
    this.existingBlockTarget.hidden = stats.length === 0;
    this.existingKeysTarget.replaceChildren(
      ...stats.map(({ key }) => {
        const label = document.createElement("label");
        label.className = "block cursor-pointer";
        const input = document.createElement("input");
        input.type = "radio";
        input.name = "existing-key";
        input.value = key.id;
        input.className = "peer sr-only";
        input.dataset.action = "change->kpi-workflow#pickExisting";
        const card = document.createElement("span");
        card.className = choiceClasses;
        card.textContent = key.name;
        label.append(input, card);
        return label;
      }),
    );

    const canLocate = canLocateKey(kpis);
    this.newKeyBlockTarget.hidden = !canLocate;
    this.limitMessageTarget.hidden = canLocate;
    this.limitMessageTarget.textContent = LIMIT_MESSAGE;
    this.suggestionsTarget.replaceChildren(
      ...availableSuggestions(kpis).map((name) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className =
          "rounded-full border border-brand-100 bg-surface px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 aria-pressed:border-brand-600 aria-pressed:bg-brand-50 aria-pressed:ring-2 aria-pressed:ring-brand-600";
        chip.textContent = name;
        chip.setAttribute("aria-pressed", "false");
        chip.dataset.action = "kpi-workflow#suggest";
        chip.dataset.kpiWorkflowNameParam = name;
        return chip;
      }),
    );
  }

  show() {
    const name = this.steps[this.stepIndex];
    this.stepTargets.forEach((step) => {
      step.hidden = step.dataset.step !== name;
    });
    const percent = Math.round(
      ((this.stepIndex + 1) / this.steps.length) * 100,
    );
    this.progressTarget.hidden = false;
    this.stepLabelTarget.textContent = `Step ${this.stepIndex + 1} of ${this.steps.length}`;
    this.progressBarTarget.setAttribute("aria-valuenow", percent);
    this.progressFillTarget.style.width = `${percent}%`;
    const first = this.stepIndex === 0;
    this.backTargets.forEach((button) => (button.hidden = first));
    this.cancelTargets.forEach((link) => (link.hidden = !first));
    if (name === "indicate") {
      this.keyNameTarget.textContent = this.locatedKeyName();
    }
    this.focusHeading(name);
  }

  showPanel(name) {
    this.progressTarget.hidden = true;
    this.stepTargets.forEach((step) => {
      step.hidden = step.dataset.step !== name;
    });
    this.focusHeading(name);
  }

  focusHeading(name) {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
    this.stepTargets
      .find((step) => step.dataset.step === name)
      ?.querySelector("h1")
      ?.focus({ preventScroll: true });
  }

  locatedKeyName() {
    const { location } = this.attempt;
    return location.keyId
      ? (keyById(this.state.kpis, location.keyId)?.name ?? "")
      : location.keyName;
  }

  syncSuggestions() {
    const typed = normaliseKeyName(this.keyInputTarget.value).toLowerCase();
    this.suggestionsTarget.querySelectorAll("button").forEach((chip) => {
      chip.setAttribute(
        "aria-pressed",
        String(typed !== "" && chip.textContent.toLowerCase() === typed),
      );
    });
  }

  uncheckExisting() {
    this.element
      .querySelectorAll('input[name="existing-key"]')
      .forEach((radio) => (radio.checked = false));
  }

  typed() {
    this.uncheckExisting();
    this.locationErrorTarget.textContent = "";
    this.syncSuggestions();
  }

  suggest({ params }) {
    this.uncheckExisting();
    this.keyInputTarget.value = params.name;
    this.locationErrorTarget.textContent = "";
    this.syncSuggestions();
  }

  pickExisting() {
    this.keyInputTarget.value = "";
    this.locationErrorTarget.textContent = "";
    this.syncSuggestions();
  }

  locate(event) {
    event.preventDefault();
    const { kpis } = this.state;
    const checked = this.element.querySelector(
      'input[name="existing-key"]:checked',
    );
    let location;
    if (checked) {
      location = { keyId: checked.value };
    } else {
      const name = normaliseKeyName(this.keyInputTarget.value);
      const existing = findKeyByName(kpis, name);
      if (existing) {
        location = { keyId: existing.id };
      } else if (!name) {
        this.locationErrorTarget.textContent = canLocateKey(kpis)
          ? "Please locate a key to continue."
          : "Please select one of your located keys to continue.";
        return;
      } else if (!canLocateKey(kpis)) {
        this.locationErrorTarget.textContent = LIMIT_MESSAGE;
        return;
      } else {
        location = { keyName: name };
      }
    }
    this.attempt.location = location;
    this.next();
  }

  indicationChanged(event) {
    if (this.attempt) this.attempt.indication = event.detail.value;
  }

  indicate() {
    this.next();
  }

  endorsementChosen(event) {
    this.attempt.endorsement = Number(event.target.value);
    this.endorsementErrorTarget.textContent = "";
  }

  next() {
    this.stepIndex = Math.min(this.steps.length - 1, this.stepIndex + 1);
    this.show();
  }

  back() {
    this.stepIndex = Math.max(0, this.stepIndex - 1);
    this.show();
  }

  another() {
    this.begin();
  }

  // Keep the finished workflow out of history so the back gesture doesn't land
  // on it: step back when returning whence we came, otherwise the link's
  // data-turbo-action="replace" swaps this entry for the destination.
  leave(event) {
    const modified =
      event.button > 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey;
    if (modified || !cameFrom(event.currentTarget.href)) return;
    event.preventDefault();
    window.history.back();
  }

  endorse(event) {
    event.preventDefault();
    if (this.submitting || this.attempt.completed) return;
    if (!this.attempt.endorsement) {
      this.endorsementErrorTarget.textContent =
        "Please select a confidence level to continue.";
      return;
    }
    this.submitting = true;
    this.submitButtonTarget.disabled = true;

    // Re-read storage so limits hold even if another tab has been busy.
    const fresh = VisitorStore.load();
    if (!fresh?.onboardingComplete) {
      window.location.replace("/");
      return;
    }
    const { id, location, indication, endorsement } = this.attempt;
    const now = new Date();
    const result = completeKpi(
      fresh.kpis,
      { id, location, indication, endorsement },
      { at: now.toISOString(), newKeyId: newId("key") },
    );

    if (result.ok) {
      fresh.kpis = result.kpis;
      if (!VisitorStore.save(fresh)) {
        this.fail(
          "Your key performance indication could not be saved in this browser. Please try again.",
        );
        return;
      }
      window.dispatchEvent(new CustomEvent("visitor:saved"));
      this.state = fresh;
      this.celebrate();
      return;
    }

    this.state = fresh;
    this.handleRejection(result.reason);
  }

  handleRejection(reason) {
    if (reason === "duplicate") {
      this.celebrate();
    } else if (reason === "allowance") {
      this.showPanel("exhausted");
    } else if (reason === "key-limit" && this.steps[0] === "locate") {
      this.renderKeyChoices();
      this.stepIndex = 0;
      this.show();
      this.locationErrorTarget.textContent = LIMIT_MESSAGE;
      this.submitting = false;
      this.submitButtonTarget.disabled = false;
    } else if (reason === "history-full") {
      this.fail(
        "Your organisation has reached its key performance indication archival capacity.",
      );
    } else {
      this.fail(
        "That key is no longer available. Please return and indicate again.",
      );
    }
  }

  fail(message) {
    this.endorsementErrorTarget.textContent = message;
    this.submitting = false;
    this.submitButtonTarget.disabled = false;
  }

  celebrate() {
    this.attempt.completed = true;
    const { kpis } = this.state;
    const day = localDay();
    const remaining = remainingToday(kpis, day);
    this.celebrationTotalTarget.textContent = totalIndicated(kpis);
    this.celebrationCapacityTarget.textContent = `${capacityPercent(kpis, day)}% (${DAILY_ALLOWANCE - remaining} of ${DAILY_ALLOWANCE})`;
    this.celebrationRemainingTarget.textContent = remaining;
    this.anotherTarget.hidden = remaining === 0;
    this.showPanel("celebration");
    this.dispatch("completed");
  }
}
