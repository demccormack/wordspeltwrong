import { Controller } from "@hotwired/stimulus";
import { STORAGE_KEY, VisitorStore } from "lib/visitor_store";
import {
  canFlatten,
  classification,
  effectiveCount,
  entropyCount,
  flatness,
  formatFlatness,
  formatImprovement,
  localDay,
  recentHistory,
} from "lib/flatness";

import {
  DAILY_ALLOWANCE,
  remainingToday,
  topKeys,
  totalIndicated,
} from "lib/kpi";
import { keyRow } from "lib/kpi_view";

const ACHIEVEMENTS = {
  "founding-stakeholder": {
    name: "Founding Stakeholder",
    detail: "You arrived before the org chart.",
  },
  "one-percent-flatter": {
    name: "1% Flatter",
    detail: "You made the management hierarchy meaningfully less vertical.",
  },
};

const PROFILE_DEFAULTS = {
  yearsExperience: "Not quantified",
  innovation: "It’s complicated",
  flatnessPreference: "We’ll discover this together",
  favouriteWeather: "Open to emergent forecasts",
};

const MIN_PRELOADER_MS = 1000;

export default class extends Controller {
  static targets = [
    "screen",
    "nameInput",
    "yearsInput",
    "innovationInput",
    "flatnessInput",
    "weatherInput",
    "greeting",
    "flatnessValue",
    "flatnessBar",
    "flatnessFill",
    "flatnessClassification",
    "flatnessImprovement",
    "flatnessNote",
    "flattenButton",
    "flatnessHistory",
    "kpiTotal",
    "kpiEmpty",
    "kpiKeys",
    "kpiExhausted",
    "kpiAllowance",
    "notification",
    "notifications",
    "achievements",
    "achievementCount",
    "profileName",
    "role",
    "profileYears",
    "profileInnovation",
    "profileFlatness",
    "profileWeather",
    "questionStage",
    "questionNumber",
    "questionProgress",
    "questionProgressFill",
    "welcomeName",
    "questionContinue",
  ];

  connect() {
    this.storageFailed = false;
    this.connectedAt = performance.now();
    this.initialise();
    this.refreshTimer = window.setInterval(() => {
      if (this.state.onboardingComplete) this.syncFromStorage();
    }, 60_000);
    this.storageListener = (event) => {
      if (event.key === STORAGE_KEY || event.key === null)
        this.syncFromStorage();
    };
    window.addEventListener("storage", this.storageListener);
    this.dismissListener = () => this.syncFromStorage();
    window.addEventListener("install-banner:dismissed", this.dismissListener);
    window.addEventListener("push-banner:updated", this.dismissListener);
  }

  initialise() {
    let outcome = "new";
    try {
      this.state = VisitorStore.load() || VisitorStore.create();
      if (this.state.onboardingComplete) {
        this.renderProfile();
        this.renderDashboard();
        this.showScreen("dashboard");
        outcome = "returning";
      }
    } catch {
      this.state = VisitorStore.create();
    }
    if (outcome === "new") this.showScreen("welcome");
    // Keep the preloader visible long enough to be seen as part of the experience.
    const remaining = Math.max(
      0,
      MIN_PRELOADER_MS - (performance.now() - this.connectedAt),
    );
    this.revealTimer = window.setTimeout(() => {
      this.element.dataset.experienceState = outcome;
    }, remaining);
  }

  disconnect() {
    window.clearTimeout(this.revealTimer);
    window.clearInterval(this.refreshTimer);
    window.removeEventListener("storage", this.storageListener);
    window.removeEventListener(
      "install-banner:dismissed",
      this.dismissListener,
    );
    window.removeEventListener("push-banner:updated", this.dismissListener);
  }

  start() {
    this.showScreen("name");
    this.nameInputTarget.focus();
  }

  continueOnboarding(event) {
    event.preventDefault();
    this.pendingName = this.nameInputTarget.value.trim().slice(0, 40);
    this.startQuestions();
  }

  continueAnonymously() {
    this.pendingName = "";
    this.startQuestions();
  }

  startQuestions() {
    this.answers = {};
    this.questionIndex = 0;
    this.welcomeNameTarget.textContent = this.pendingName
      ? `${this.pendingName}, we're so glad you're here.`
      : "We're so glad you're here.";
    this.showScreen("questions");
    this.showQuestion();
  }

  answerQuestion(event) {
    event.preventDefault();
    const fields = [
      "yearsExperience",
      "innovation",
      "flatnessPreference",
      "favouriteWeather",
    ];
    const targets = [
      this.yearsInputTarget,
      this.innovationInputTarget,
      this.flatnessInputTarget,
      this.weatherInputTarget,
    ];
    this.answers[fields[this.questionIndex]] =
      targets[this.questionIndex].value;

    if (this.questionIndex < fields.length - 1) {
      this.questionIndex += 1;
      this.showQuestion();
      return;
    }

    this.finishOnboarding();
  }

  finishOnboarding() {
    this.state = VisitorStore.create();
    this.state.onboardingComplete = true;
    this.state.profile = {
      firstName: this.pendingName || "",
      ...this.answers,
    };
    this.state.achievements = ["founding-stakeholder"];
    this.addNotification(
      "Welcome aboard. Your role is Founding Stakeholder; your reporting line is still under review.",
    );
    this.persistState();
    this.renderProfile();
    this.renderDashboard();
    this.showScreen("dashboard");
    this.element.dispatchEvent(
      new CustomEvent("experience:welcome", { bubbles: true }),
    );
  }

  flatten() {
    if (!this.state.onboardingComplete) return;
    if (!this.flatteningPending) {
      this.setFlatteningPending(true);
      return;
    }
    this.setFlatteningPending(false);

    if (!this.storageFailed) this.state = VisitorStore.load() || this.state;
    const now = new Date();
    this.accountForEntropy(now.getTime());
    if (!canFlatten(this.state.progress, now)) {
      this.renderDashboard();
      return;
    }
    const before = effectiveCount(this.state.progress, now.getTime());
    const previousClassification = classification(before);
    this.state.progress.flattenings.push({
      at: now.toISOString(),
      day: localDay(now),
    });
    const nextClassification = classification(before + 1);
    const recovery = flatness(before) < 0 && flatness(before + 1) >= 0;
    this.flatnessImprovementTarget.textContent = `+${formatImprovement(before)} mPc. Congratulations! You've eliminated 1% of your remaining hierarchical thickness.`;
    if (recovery) {
      this.addNotification(
        "A significant organisational milestone: you have returned from the bread domain to the pancake domain.",
      );
    } else if (previousClassification !== nextClassification) {
      this.addNotification(
        `Organisational milestone: your maturity classification is now ${nextClassification}.`,
      );
    }
    if (!this.state.achievements.includes("one-percent-flatter")) {
      this.state.achievements.push("one-percent-flatter");
      this.addNotification(
        "Achievement unlocked: 1% Flatter. The organisation has noticed your strategic absence.",
      );
    }
    this.persistState();
    this.renderDashboard();
    this.element.dispatchEvent(
      new CustomEvent("experience:flattened", { bubbles: true }),
    );
  }

  showDashboard() {
    this.renderDashboard();
    this.showScreen("dashboard");
  }

  showProfile() {
    this.renderProfile();
    this.showScreen("profile");
  }

  reset() {
    VisitorStore.reset();
    this.announceSaved();
    this.state = VisitorStore.create();
    this.storageFailed = false;
    this.flatnessImprovementTarget.textContent = "";
    this.element.querySelectorAll("form").forEach((form) => form.reset());
    this.showScreen("welcome");
  }

  setFlatteningPending(pending) {
    if (pending === Boolean(this.flatteningPending)) return;
    this.flatteningPending = pending;
    const button = this.flattenButtonTarget;
    // Keep the original width so the shorter caption doesn't shrink the button.
    button.style.minWidth = pending ? `${button.offsetWidth}px` : "";
    button.textContent = pending ? "Confirm" : "Flatten by 1%";
  }

  showScreen(name) {
    this.setFlatteningPending(false);
    this.screenTargets.forEach((screen) => {
      screen.hidden = screen.dataset.experienceScreenName !== name;
    });
  }

  showQuestion() {
    this.questionStageTargets.forEach((stage, index) => {
      stage.hidden = index !== this.questionIndex;
    });
    const step = this.questionIndex + 2;
    const progress = step * 20;
    this.questionNumberTarget.textContent = `Step ${step} of 5`;
    this.questionProgressTarget.setAttribute("aria-valuenow", progress);
    this.questionProgressFillTarget.style.width = `${progress}%`;
    this.questionContinueTarget.textContent =
      this.questionIndex === this.questionStageTargets.length - 1
        ? "✨ Align me with the organisation ✨"
        : "Continue →";
  }

  addNotification(message) {
    this.state.notifications.unshift(message);
    this.state.notifications = this.state.notifications.slice(0, 4);
  }

  announceSaved() {
    window.dispatchEvent(new CustomEvent("visitor:saved"));
  }

  persistState() {
    if (VisitorStore.save(this.state)) {
      this.storageFailed = false;
      this.announceSaved();
      return;
    }
    if (!this.storageFailed) {
      this.addNotification(
        "Your progress could not be saved in this browser and may be lost when you leave.",
      );
    }
    this.storageFailed = true;
  }

  syncFromStorage() {
    if (this.storageFailed) return;
    const saved = VisitorStore.load();
    if (!saved) {
      this.state = VisitorStore.create();
      this.flatnessImprovementTarget.textContent = "";
      this.element.querySelectorAll("form").forEach((form) => form.reset());
      this.showScreen("welcome");
      return;
    }
    const wasOnboarded = this.state.onboardingComplete;
    this.state = saved;
    if (saved.onboardingComplete) {
      this.renderProfile();
      this.renderDashboard();
      if (!wasOnboarded) this.showScreen("dashboard");
    } else {
      this.showScreen("welcome");
    }
  }

  accountForEntropy(now = Date.now()) {
    const progress = this.state.progress;
    const count = entropyCount(progress.establishedAt, now);
    if (count > progress.observedEntropy) {
      const previous = classification(
        progress.flattenings.length - progress.observedEntropy,
      );
      const current = classification(effectiveCount(progress, now));
      this.addNotification(
        `Your organisation has experienced spontaneous hierarchical regrowth in accordance with the Law of Hierarchical Entropy (${count - progress.observedEntropy} event${count - progress.observedEntropy === 1 ? "" : "s"}), reducing organisational flatness.${previous !== current ? ` Its maturity classification is now ${current}.` : ""}`,
      );
      progress.observedEntropy = count;
      this.persistState();
    }
  }

  renderDashboard() {
    const now = new Date();
    this.accountForEntropy(now.getTime());
    this.greetingTarget.textContent =
      this.state.profile.firstName || "Stakeholder";
    const count = effectiveCount(this.state.progress, now.getTime());
    const value = flatness(count);
    const percentage = Math.min(100, Math.max(0, value / 10));
    this.flatnessValueTarget.textContent = formatFlatness(count);
    this.flatnessClassificationTarget.textContent = classification(count);
    this.flatnessBarTarget.setAttribute("aria-valuenow", percentage);
    this.flatnessBarTarget.setAttribute(
      "aria-valuetext",
      `${formatFlatness(count)} mPc; ${classification(count)}`,
    );
    this.flatnessFillTarget.style.width = `${percentage}%`;
    const flattenable = canFlatten(this.state.progress, now);
    this.flattenButtonTarget.disabled = !flattenable;
    this.flatnessNoteTarget.textContent = flattenable
      ? "One decisive action. A slightly more horizontal tomorrow."
      : "Systemic change takes time. Return tomorrow for your next opportunity.";
    if (this.flattenButtonTarget.disabled) this.setFlatteningPending(false);
    this.flatnessHistoryTarget.replaceChildren();
    recentHistory(this.state.progress, now.getTime()).forEach((event) => {
      const item = document.createElement("li");
      item.textContent = `${new Date(event.at).toLocaleDateString("en-GB")} — ${event.type}`;
      this.flatnessHistoryTarget.append(item);
    });
    this.renderKpis(now);
    this.notificationTarget.replaceChildren();
    this.notificationsTarget.replaceChildren();
    this.state.notifications.forEach((message, index) => {
      const item = document.createElement("li");
      item.className = "notification";
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = index === 0 ? "✨" : "📊";
      const copy = document.createElement("p");
      copy.textContent = message;
      item.append(icon, copy);
      this.notificationsTarget.append(item);
    });
    this.achievementsTarget.replaceChildren();
    const achievements = this.state.achievements
      .map((key) => ACHIEVEMENTS[key])
      .filter(Boolean);
    this.achievementCountTarget.textContent = String(achievements.length);
    achievements.forEach(({ name, detail }) => {
      const item = document.createElement("article");
      item.className = "achievement";
      const title = document.createElement("h3");
      title.className = "font-bold";
      title.textContent = `🏅 ${name}`;
      const description = document.createElement("p");
      description.className = "mt-1 text-sm";
      description.textContent = detail;
      item.append(title, description);
      this.achievementsTarget.append(item);
    });
  }

  renderKpis(now) {
    const { kpis } = this.state;
    const remaining = remainingToday(kpis, localDay(now));
    const keys = topKeys(kpis);
    this.kpiTotalTarget.textContent = totalIndicated(kpis);
    this.kpiEmptyTargets.forEach((el) => (el.hidden = keys.length > 0));
    this.kpiExhaustedTarget.hidden = remaining > 0;
    this.kpiAllowanceTarget.textContent = `${remaining} of ${DAILY_ALLOWANCE} key performance indications remaining today`;
    this.kpiKeysTarget.replaceChildren(
      ...keys.map((stat) =>
        keyRow(stat, { from: "dashboard", canIndicate: remaining > 0 }),
      ),
    );
  }

  renderProfile() {
    const { profile } = this.state;
    this.profileNameTarget.textContent =
      profile.firstName || "Anonymous Stakeholder";
    this.roleTarget.textContent = this.state.achievements.includes(
      "one-percent-flatter",
    )
      ? "Director of Strategic Flatness"
      : "Founding Stakeholder";
    this.profileYearsTarget.textContent =
      profile.yearsExperience || PROFILE_DEFAULTS.yearsExperience;
    this.profileInnovationTarget.textContent =
      profile.innovation || PROFILE_DEFAULTS.innovation;
    this.profileFlatnessTarget.textContent =
      profile.flatnessPreference || PROFILE_DEFAULTS.flatnessPreference;
    this.profileWeatherTarget.textContent =
      profile.favouriteWeather || PROFILE_DEFAULTS.favouriteWeather;
  }
}
