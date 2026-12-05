import { Controller } from "@hotwired/stimulus";
import { STORAGE_KEY, VisitorStore } from "lib/visitor_store";
import {
  classifyPerformance,
  DAILY_ALLOWANCE,
  MAX_KEYS,
  capacityPercent,
  confidenceName,
  formatPerformance,
  historyNewestFirst,
  keyById,
  keyStats,
  remainingToday,
  totalIndicated,
} from "lib/kpi";
import { localDay } from "lib/flatness";
import { formatDateTime, keyRow, loadOnboardedVisitor } from "lib/kpi_view";

const HISTORY_PAGE_SIZE = 10;

export default class extends Controller {
  static targets = [
    "content",
    "indicate",
    "total",
    "keyCount",
    "keyLimit",
    "capacity",
    "capacityBar",
    "capacityFill",
    "allowance",
    "keys",
    "keysEmpty",
    "history",
    "historyEmpty",
    "more",
  ];

  connect() {
    this.state = loadOnboardedVisitor();
    if (!this.state) return;
    this.historyShown = HISTORY_PAGE_SIZE;
    this.contentTarget.hidden = false;
    this.render();
    this.storageListener = (event) => {
      if (event.key === STORAGE_KEY || event.key === null) this.refresh();
    };
    window.addEventListener("storage", this.storageListener);
    // Picks up the next calendar day without needing a reload.
    this.refreshTimer = window.setInterval(() => this.refresh(), 60_000);
  }

  disconnect() {
    window.removeEventListener("storage", this.storageListener);
    window.clearInterval(this.refreshTimer);
  }

  refresh() {
    const saved = VisitorStore.load();
    if (!saved?.onboardingComplete) {
      window.location.replace("/");
      return;
    }
    this.state = saved;
    this.render();
  }

  showMore() {
    this.historyShown += HISTORY_PAGE_SIZE;
    this.renderHistory();
  }

  render() {
    const { kpis } = this.state;
    const day = localDay();
    const remaining = remainingToday(kpis, day);
    const percent = capacityPercent(kpis, day);

    this.totalTarget.textContent = totalIndicated(kpis);
    this.keyCountTarget.textContent = kpis.keys.length;
    this.keyLimitTarget.textContent = MAX_KEYS;
    this.capacityTarget.textContent = `${percent}%`;
    this.capacityBarTarget.setAttribute("aria-valuenow", percent);
    this.capacityFillTarget.style.width = `${percent}%`;
    this.allowanceTarget.textContent =
      remaining > 0
        ? `${remaining} of ${DAILY_ALLOWANCE} key performance indications remaining today`
        : "Peak KPI capacity achieved. Please refrain from further key performance indication until tomorrow.";
    this.setIndicateEnabled(remaining > 0);

    const stats = keyStats(kpis);
    this.keysEmptyTarget.hidden = stats.length > 0;
    this.keysTarget.replaceChildren(
      ...stats.map((stat) =>
        keyRow(stat, { from: "kpis", canIndicate: remaining > 0 }),
      ),
    );
    this.renderHistory();
  }

  setIndicateEnabled(enabled) {
    const link = this.indicateTarget;
    if (enabled) {
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
      link.classList.remove("pointer-events-none", "opacity-50");
    } else {
      link.setAttribute("aria-disabled", "true");
      link.setAttribute("tabindex", "-1");
      link.classList.add("pointer-events-none", "opacity-50");
    }
  }

  renderHistory() {
    const history = historyNewestFirst(this.state.kpis);
    this.historyEmptyTarget.hidden = history.length > 0;
    this.moreTarget.hidden = history.length <= this.historyShown;
    this.historyTarget.replaceChildren(
      ...history.slice(0, this.historyShown).map((kpi) => {
        const item = document.createElement("li");
        item.className =
          "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-brand-100 p-4";
        const copy = document.createElement("div");
        copy.className = "min-w-0";
        const name = document.createElement("p");
        name.className = "break-words font-semibold";
        name.textContent =
          keyById(this.state.kpis, kpi.keyId)?.name ?? "Unknown key";
        const detail = document.createElement("p");
        detail.className = "text-sm text-slate-600";
        detail.textContent = `${classifyPerformance(kpi.indication).name} · ${confidenceName(kpi.endorsement)}`;
        const date = document.createElement("p");
        date.className = "text-sm text-slate-500";
        date.textContent = formatDateTime(kpi.at);
        copy.append(name, detail, date);
        const performance = document.createElement("p");
        performance.className = "text-2xl font-extrabold text-brand-700";
        performance.textContent = formatPerformance(kpi.indication);
        item.append(copy, performance);
        return item;
      }),
    );
  }
}
